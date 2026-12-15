/**
 * PDF pipeline consumer. Wires a queue (SQS or memory) to the render/upload
 * workflow:
 *
 *   job {invoiceId} -> load invoice -> PDFKit render -> storage.put ->
 *   invoice.pdfKey = key
 *
 * Idempotent: re-delivery simply re-renders the same deterministic PDF and
 * overwrites the same S3 key, so at-least-once delivery is safe.
 */

import { PrismaClient } from '@prisma/client';
import { renderInvoicePdf } from '../invoices/pdf.js';
import { DomainError } from '../errors.js';
import { InvalidTransitionError } from '../invoices/state-machine.js';
import { outstandingCents } from '../invoices/repo.js';
import type { ObjectStore } from '../storage/types.js';
import type { InvoicePdfJob, JobHandler, QueueConsumer } from './types.js';

export interface PdfConsumerDeps {
  db: PrismaClient;
  storage: ObjectStore;
  /** Prefix for object keys, e.g. "invoices". */
  keyPrefix?: string;
}

export interface InvoicePdfJobResult {
  invoiceId: string;
  pdfKey: string;
  bytes: number;
}

/** Build the deterministic S3 key for an invoice PDF. */
export function invoicePdfKey(keyPrefix: string, invoiceNumber: string): string {
  return `${keyPrefix}/${invoiceNumber}.pdf`;
}

/**
 * Process one invoice-PDF job. Throws DomainError for missing/incomplete
 * invoices so queue adapters can distinguish poison messages from transient
 * failures (SQS adapter leaves those messages for redelivery).
 */
export async function processInvoicePdfJob(deps: PdfConsumerDeps, job: InvoicePdfJob): Promise<InvoicePdfJobResult> {
  const invoice = await deps.db.invoice.findUnique({
    where: { id: job.invoiceId },
    include: { lines: true, payments: true, customer: { select: { id: true, name: true, email: true } } },
  });
  if (!invoice) {
    throw new DomainError('INVOICE_NOT_FOUND', `PDF job references unknown invoice ${job.invoiceId}.`, {
      invoiceId: job.invoiceId,
    });
  }
  if (invoice.status === 'draft') {
    throw new InvalidTransitionError(
      'draft',
      'sent',
      `Invoice ${invoice.number} is still a draft; send it before requesting a PDF.`,
    );
  }

  const pdf = await renderInvoicePdf({
    number: invoice.number,
    status: invoice.status,
    issueDate: invoice.issueDate.toISOString(),
    dueDate: invoice.dueDate.toISOString(),
    customer: invoice.customer,
    lines: invoice.lines,
    subtotalCents: invoice.subtotalCents,
    taxCents: invoice.taxCents,
    totalCents: invoice.totalCents,
    paidCents: invoice.totalCents - outstandingCents(invoice),
  });

  const key = invoicePdfKey(deps.keyPrefix ?? 'invoices', invoice.number);
  await deps.storage.put({ key, body: pdf, contentType: 'application/pdf' });
  await deps.db.invoice.update({ where: { id: invoice.id }, data: { pdfKey: key } });

  return { invoiceId: invoice.id, pdfKey: key, bytes: pdf.byteLength };
}

/** Start a consumer bound to a queue; returns the wrapped handler for tests. */
export function startPdfConsumer(deps: PdfConsumerDeps, queue: QueueConsumer): JobHandler {
  const handler: JobHandler = async (job) => {
    try {
      await processInvoicePdfJob(deps, job);
    } catch (error) {
      // Logged and swallowed: the queue layer owns redelivery/DLQ policy.
      // For the memory queue, tests can call processInvoicePdfJob directly
      // to assert on errors.
      console.error('[pdf-consumer] job failed', {
        invoiceId: job.invoiceId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  };
  queue.start(handler);
  return handler;
}
