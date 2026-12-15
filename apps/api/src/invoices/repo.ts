/**
 * Invoice workflow repository: creation, lifecycle transitions, payment
 * application. Every status change goes through the pure state machine and
 * every money movement goes through the ledger — this module is orchestration
 * only, never arithmetic.
 */

import { PrismaClient, type Invoice, type Payment } from '@prisma/client';
import { InvalidTransitionError, assertTransition } from './state-machine.js';
import { buildInvoiceSentLines, buildPaymentLines, postJournalEntry, ACCOUNT_CODES, type DbClient } from '../ledger/repo.js';
import { DomainError } from '../errors.js';
import type { ObjectStore } from '../storage/types.js';

export interface InvoiceLineInput {
  description: string;
  quantity: number;
  unitPriceCents: number;
}

export interface CreateInvoiceInput {
  customerId: string;
  lines: readonly InvoiceLineInput[];
  taxCents?: number;
  issueDate: string | Date;
  dueDate: string | Date;
}

export interface InvoiceWithRelations extends Invoice {
  lines: { id: string; description: string; quantity: number; unitPriceCents: number; amountCents: number }[];
  payments: Payment[];
  customer: { id: string; name: string; email: string };
}

const INVOICE_INCLUDE = {
  lines: true,
  payments: true,
  customer: { select: { id: true, name: true, email: true } },
} as const;

function toDate(input: string | Date, field: string): Date {
  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    throw new DomainError('INVALID_DATE', `${field} is not a parseable date.`, { value: String(input) });
  }
  return parsed;
}

function assertLineInputs(lines: readonly InvoiceLineInput[]): void {
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new DomainError('INVALID_INVOICE_LINES', 'An invoice requires at least one line item.');
  }
  for (const [index, line] of lines.entries()) {
    if (typeof line.description !== 'string' || line.description.trim() === '') {
      throw new DomainError('INVALID_INVOICE_LINES', `Line ${index}: description is required.`, { index });
    }
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1) {
      throw new DomainError('INVALID_INVOICE_LINES', `Line ${index}: quantity must be an integer >= 1.`, {
        index,
        quantity: line.quantity,
      });
    }
    if (!Number.isSafeInteger(line.unitPriceCents) || line.unitPriceCents <= 0) {
      throw new DomainError('INVALID_INVOICE_LINES', `Line ${index}: unitPriceCents must be a positive integer.`, {
        index,
        unitPriceCents: line.unitPriceCents,
      });
    }
  }
}

/** Deterministic invoice number: INV-<year>-<zero-padded sequence>. */
export function formatInvoiceNumber(year: number, sequence: number): string {
  return `INV-${year}-${String(sequence).padStart(4, '0')}`;
}

export async function createInvoice(db: PrismaClient, input: CreateInvoiceInput): Promise<InvoiceWithRelations> {
  assertLineInputs(input.lines);

  const issueDate = toDate(input.issueDate, 'issueDate');
  const dueDate = toDate(input.dueDate, 'dueDate');
  if (dueDate.getTime() < issueDate.getTime()) {
    throw new DomainError('INVALID_DATE', 'dueDate must not precede issueDate.', {
      issueDate: issueDate.toISOString(),
      dueDate: dueDate.toISOString(),
    });
  }

  const taxCents = input.taxCents ?? 0;
  if (!Number.isSafeInteger(taxCents) || taxCents < 0) {
    throw new DomainError('INVALID_INVOICE_LINES', 'taxCents must be a non-negative integer.', { taxCents });
  }

  return db.$transaction(async (tx) => {
    const customer = await tx.customer.findUnique({ where: { id: input.customerId } });
    if (!customer) {
      throw new DomainError('CUSTOMER_NOT_FOUND', `Customer ${input.customerId} does not exist.`, {
        customerId: input.customerId,
      });
    }

    const year = issueDate.getUTCFullYear();
    const count = await tx.invoice.count();
    const number = formatInvoiceNumber(year, count + 1);

    const created = await tx.invoice.create({
      data: {
        number,
        customerId: input.customerId,
        status: 'draft',
        issueDate,
        dueDate,
        taxCents,
        subtotalCents: input.lines.reduce((sum, line) => sum + line.quantity * line.unitPriceCents, 0),
        totalCents: input.lines.reduce((sum, line) => sum + line.quantity * line.unitPriceCents, 0) + taxCents,
        lines: {
          create: input.lines.map((line) => ({
            description: line.description,
            quantity: line.quantity,
            unitPriceCents: line.unitPriceCents,
            amountCents: line.quantity * line.unitPriceCents,
          })),
        },
      },
      include: INVOICE_INCLUDE,
    });
    return created as InvoiceWithRelations;
  });
}

export async function getInvoice(db: PrismaClient, id: string): Promise<InvoiceWithRelations> {
  const invoice = await db.invoice.findUnique({ where: { id }, include: INVOICE_INCLUDE });
  if (!invoice) {
    throw new DomainError('INVOICE_NOT_FOUND', `Invoice ${id} does not exist.`, { invoiceId: id });
  }
  return invoice as InvoiceWithRelations;
}

export async function listInvoices(db: PrismaClient, status?: string): Promise<InvoiceWithRelations[]> {
  const where = status ? { status: status as Invoice['status'] } : undefined;
  const invoices = await db.invoice.findMany({
    where,
    include: INVOICE_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });
  return invoices as InvoiceWithRelations[];
}

/**
 * draft -> sent. Posts the receivable: debit AR (total), credit Revenue
 * (subtotal) and Sales Tax Payable (tax), atomically with the status change.
 */
export async function sendInvoice(db: PrismaClient, id: string): Promise<InvoiceWithRelations> {
  return db.$transaction(async (tx) => {
    const invoice = await tx.invoice.findUnique({ where: { id }, include: INVOICE_INCLUDE });
    if (!invoice) {
      throw new DomainError('INVOICE_NOT_FOUND', `Invoice ${id} does not exist.`, { invoiceId: id });
    }
    assertTransition(invoice.status, 'sent');

    await postJournalEntry(tx, {
      date: invoice.issueDate,
      memo: `Invoice ${invoice.number} issued to ${invoice.customer.name}`,
      source: `invoice:${invoice.number}:sent`,
      lines: buildInvoiceSentLines({
        subtotalCents: invoice.subtotalCents,
        taxCents: invoice.taxCents,
        totalCents: invoice.totalCents,
      }),
    });

    const updated = await tx.invoice.update({
      where: { id },
      data: { status: 'sent' },
      include: INVOICE_INCLUDE,
    });
    return updated as InvoiceWithRelations;
  });
}

/**
 * sent -> void. Only unpaid invoices can be voided (handling payments would
 * require refund/reversal flows that are out of scope — see docs/adr/0002).
 * The original receivable posting is reversed with a balancing entry so the
 * trial balance stays truthful after a void.
 */
export async function voidInvoice(db: PrismaClient, id: string): Promise<InvoiceWithRelations> {
  return db.$transaction(async (tx) => {
    const invoice = await tx.invoice.findUnique({ where: { id }, include: { payments: true, customer: true, lines: true } });
    if (!invoice) {
      throw new DomainError('INVOICE_NOT_FOUND', `Invoice ${id} does not exist.`, { invoiceId: id });
    }
    assertTransition(invoice.status, 'void');

    if (invoice.payments.length > 0) {
      throw new DomainError(
        'VOID_WITH_PAYMENTS',
        `Invoice ${invoice.number} has ${invoice.payments.length} recorded payment(s) and cannot be voided.`,
        { invoiceId: id, paymentCount: invoice.payments.length },
      );
    }

    await postJournalEntry(tx, {
      date: new Date(),
      memo: `Invoice ${invoice.number} voided — reversing receivable posting`,
      source: `invoice:${invoice.number}:void`,
      lines: [
        {
          accountCode: ACCOUNT_CODES.accountsReceivable,
          accountName: 'Accounts Receivable',
          amountCents: invoice.totalCents,
          direction: 'credit',
        },
        {
          accountCode: ACCOUNT_CODES.productRevenue,
          accountName: 'Product Revenue',
          amountCents: invoice.subtotalCents,
          direction: 'debit',
        },
        ...(invoice.taxCents > 0
          ? [
              {
                accountCode: ACCOUNT_CODES.salesTaxPayable,
                accountName: 'Sales Tax Payable',
                amountCents: invoice.taxCents,
                direction: 'debit' as const,
              },
            ]
          : []),
      ],
    });

    const updated = await tx.invoice.update({
      where: { id },
      data: { status: 'void' },
      include: INVOICE_INCLUDE,
    });
    return updated as InvoiceWithRelations;
  });
}

/**
 * Apply a payment to a sent invoice. Debits Cash, credits AR, and flips the
 * invoice to `paid` only when the outstanding balance reaches exactly zero.
 * Partial payments are allowed; overpayments are rejected.
 */
export async function recordPayment(db: PrismaClient, invoiceId: string, amountCents: number): Promise<Payment> {
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    throw new DomainError('INVALID_AMOUNT', 'amountCents must be a positive integer.', { amountCents });
  }

  return db.$transaction(async (tx) => {
    const invoice = await tx.invoice.findUnique({
      where: { id: invoiceId },
      include: { payments: true, customer: true },
    });
    if (!invoice) {
      throw new DomainError('INVOICE_NOT_FOUND', `Invoice ${invoiceId} does not exist.`, { invoiceId });
    }
    if (invoice.status !== 'sent') {
      throw new InvalidTransitionError(
        invoice.status,
        'paid',
        `Payments can only be applied to sent invoices (invoice ${invoice.number} is ${invoice.status}).`,
      );
    }

    const paidSoFar = invoice.payments.reduce((sum, payment) => sum + payment.amountCents, 0);
    const outstanding = invoice.totalCents - paidSoFar;
    if (amountCents > outstanding) {
      throw new DomainError(
        'PAYMENT_EXCEEDS_BALANCE',
        `Payment of ${amountCents}c exceeds outstanding balance of ${outstanding}c.`,
        { amountCents, outstandingCents: outstanding, totalCents: invoice.totalCents },
      );
    }

    const entry = await postJournalEntry(tx, {
      date: new Date(),
      memo: `Payment of ${amountCents}c for invoice ${invoice.number}`,
      source: `invoice:${invoice.number}:payment`,
      lines: buildPaymentLines(amountCents),
    });

    const payment = await tx.payment.create({
      data: {
        invoiceId,
        amountCents,
        journalEntryId: entry.id,
      },
    });

    if (amountCents === outstanding) {
      assertTransition('sent', 'paid');
      await tx.invoice.update({ where: { id: invoiceId }, data: { status: 'paid' } });
    }

    return payment;
  });
}

/** Resolve a presigned download URL for a rendered invoice PDF. */
export async function getInvoicePdfUrl(
  db: PrismaClient,
  storage: ObjectStore,
  invoiceId: string,
): Promise<{ invoice: InvoiceWithRelations; url: string; pdfKey: string }> {
  const invoice = await getInvoice(db, invoiceId);
  if (!invoice.pdfKey) {
    throw new DomainError('PDF_NOT_READY', `PDF for invoice ${invoice.number} has not been rendered yet.`, {
      invoiceId,
      status: invoice.status,
    });
  }
  const url = await storage.presignGet(invoice.pdfKey);
  return { invoice, url, pdfKey: invoice.pdfKey };
}

export function outstandingCents(invoice: Pick<InvoiceWithRelations, 'totalCents' | 'payments'>): number {
  const paid = invoice.payments.reduce((sum, payment) => sum + payment.amountCents, 0);
  return invoice.totalCents - paid;
}

/** Shared include shape, exported for the GraphQL layer and consumers. */
export function invoiceInclude() {
  return INVOICE_INCLUDE;
}

export type { DbClient };
