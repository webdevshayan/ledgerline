/**
 * Deterministic demo seed. Run via `npx prisma db seed` (dev) or
 * `node dist/prisma/seed.js` (docker). Safe to re-run: it resets demo tables
 * in dependency order, then recreates the exact same data every time, so
 * screenshots, tests, and the live demo stay reproducible.
 *
 * Chart of accounts:
 *   1000 Cash                 (ASSET,     debit-normal)
 *   1100 Accounts Receivable  (ASSET,     debit-normal)
 *   2200 Sales Tax Payable    (LIABILITY, credit-normal)
 *   4000 Product Revenue      (REVENUE,   credit-normal)
 */

import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/auth.js';
import { postJournalEntry, ACCOUNT_CODES } from '../src/ledger/repo.js';

const db = new PrismaClient();

const ACCOUNTS = [
  { code: ACCOUNT_CODES.cash, name: 'Cash', type: 'ASSET' as const, normalBalance: 'debit' as const },
  {
    code: ACCOUNT_CODES.accountsReceivable,
    name: 'Accounts Receivable',
    type: 'ASSET' as const,
    normalBalance: 'debit' as const,
  },
  {
    code: ACCOUNT_CODES.salesTaxPayable,
    name: 'Sales Tax Payable',
    type: 'LIABILITY' as const,
    normalBalance: 'credit' as const,
  },
  {
    code: ACCOUNT_CODES.productRevenue,
    name: 'Product Revenue',
    type: 'REVENUE' as const,
    normalBalance: 'credit' as const,
  },
];

const USERS = [
  {
    email: 'owner@ledgerline.dev',
    name: 'Demo Owner',
    role: 'owner' as const,
    password: 'demo-password-1',
  },
  {
    email: 'clerk@ledgerline.dev',
    name: 'Demo Clerk',
    role: 'clerk' as const,
    password: 'demo-password-2',
  },
];

const CUSTOMERS = [
  { name: 'Acme Studio LLC', email: 'billing@acme-studio.example' },
  { name: 'Brightline Cafe', email: 'accounts@brightlinecafe.example' },
  { name: 'Cove Analytics Inc', email: 'ap@coveanalytics.example' },
];

async function reset(): Promise<void> {
  await db.journalLine.deleteMany();
  await db.journalEntry.deleteMany();
  await db.payment.deleteMany();
  await db.invoiceLine.deleteMany();
  await db.invoice.deleteMany();
  await db.customer.deleteMany();
  await db.account.deleteMany();
  await db.user.deleteMany();
}

async function seedAccounts(): Promise<void> {
  for (const account of ACCOUNTS) {
    await db.account.create({ data: account });
  }
}

async function seedUsers(): Promise<void> {
  for (const user of USERS) {
    await db.user.create({
      data: {
        email: user.email,
        name: user.name,
        role: user.role,
        passwordHash: await hashPassword(user.password),
      },
    });
  }
}

async function seedCustomers(): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const customer of CUSTOMERS) {
    const created = await db.customer.create({ data: customer });
    ids.set(customer.name, created.id);
  }
  return ids;
}

interface SeedInvoiceSpec {
  number: string;
  customer: string;
  status: 'draft' | 'sent' | 'paid';
  issueDate: Date;
  dueDate: Date;
  taxCents: number;
  lines: { description: string; quantity: number; unitPriceCents: number }[];
  /** For paid invoices: total settlement in one payment on this date. */
  paidOn?: Date;
}

/**
 * Invoice specs (deterministic money, dates in Q1 2026):
 * - INV-2026-0001: draft, Acme Studio, no postings yet.
 * - INV-2026-0002: sent with 5% sales tax, Brightline Cafe — receivable posted.
 * - INV-2026-0003: paid, Cove Analytics — receivable posted + payment settled.
 */
const INVOICES: SeedInvoiceSpec[] = [
  {
    number: 'INV-2026-0001',
    customer: 'Acme Studio LLC',
    status: 'draft',
    issueDate: new Date('2026-01-05T09:00:00.000Z'),
    dueDate: new Date('2026-01-19T09:00:00.000Z'),
    taxCents: 0,
    lines: [
      { description: 'Brand identity design sprint', quantity: 1, unitPriceCents: 120000 },
      { description: 'Logo package revisions (3 rounds)', quantity: 3, unitPriceCents: 7500 },
    ],
  },
  {
    number: 'INV-2026-0002',
    customer: 'Brightline Cafe',
    status: 'sent',
    issueDate: new Date('2026-01-12T09:00:00.000Z'),
    dueDate: new Date('2026-01-26T09:00:00.000Z'),
    taxCents: 2250,
    lines: [
      { description: 'Point-of-sale menu template setup', quantity: 2, unitPriceCents: 15000 },
      { description: 'Staff training session (half day)', quantity: 1, unitPriceCents: 15000 },
    ],
  },
  {
    number: 'INV-2026-0003',
    customer: 'Cove Analytics Inc',
    status: 'paid',
    issueDate: new Date('2026-01-20T09:00:00.000Z'),
    dueDate: new Date('2026-02-03T09:00:00.000Z'),
    taxCents: 0,
    lines: [
      { description: 'Dashboard analytics integration', quantity: 1, unitPriceCents: 80000 },
      { description: 'Data migration support (per hour)', quantity: 10, unitPriceCents: 4000 },
    ],
  },
];

async function seedInvoices(customerIds: Map<string, string>): Promise<void> {
  let sequence = 0;

  for (const spec of INVOICES) {
    sequence += 1;
    const subtotalCents = spec.lines.reduce((sum, line) => sum + line.quantity * line.unitPriceCents, 0);
    const totalCents = subtotalCents + spec.taxCents;
    const customerId = customerIds.get(spec.customer);
    if (!customerId) throw new Error(`Seed references unknown customer ${spec.customer}`);

    const invoice = await db.invoice.create({
      data: {
        number: spec.number,
        customerId,
        status: spec.status === 'draft' ? 'draft' : 'sent',
        issueDate: spec.issueDate,
        dueDate: spec.dueDate,
        subtotalCents,
        taxCents: spec.taxCents,
        totalCents,
        lines: { create: spec.lines.map((line) => ({ ...line, amountCents: line.quantity * line.unitPriceCents })) },
      },
    });

    if (spec.status !== 'draft') {
      await postJournalEntry(db, {
        date: spec.issueDate,
        memo: `Invoice ${spec.number} issued to ${spec.customer}`,
        source: `invoice:${spec.number}:sent`,
        lines: [
          {
            accountCode: ACCOUNT_CODES.accountsReceivable,
            accountName: 'Accounts Receivable',
            amountCents: totalCents,
            direction: 'debit',
          },
          {
            accountCode: ACCOUNT_CODES.productRevenue,
            accountName: 'Product Revenue',
            amountCents: subtotalCents,
            direction: 'credit',
          },
          ...(spec.taxCents > 0
            ? [
                {
                  accountCode: ACCOUNT_CODES.salesTaxPayable,
                  accountName: 'Sales Tax Payable',
                  amountCents: spec.taxCents,
                  direction: 'credit' as const,
                },
              ]
            : []),
        ],
      });
    }

    if (spec.status === 'paid' && spec.paidOn) {
      const entry = await postJournalEntry(db, {
        date: spec.paidOn,
        memo: `Payment of ${totalCents}c for invoice ${spec.number}`,
        source: `invoice:${spec.number}:payment`,
        lines: [
          {
            accountCode: ACCOUNT_CODES.cash,
            accountName: 'Cash',
            amountCents: totalCents,
            direction: 'debit',
          },
          {
            accountCode: ACCOUNT_CODES.accountsReceivable,
            accountName: 'Accounts Receivable',
            amountCents: totalCents,
            direction: 'credit',
          },
        ],
      });
      await db.payment.create({
        data: {
          invoiceId: invoice.id,
          amountCents: totalCents,
          receivedAt: spec.paidOn,
          journalEntryId: entry.id,
        },
      });
      await db.invoice.update({ where: { id: invoice.id }, data: { status: 'paid' } });
    }
  }
}

async function main(): Promise<void> {
  await reset();
  await seedAccounts();
  await seedUsers();
  const customerIds = await seedCustomers();
  await seedInvoices(customerIds);

  const counts = {
    users: await db.user.count(),
    accounts: await db.account.count(),
    customers: await db.customer.count(),
    invoices: await db.invoice.count(),
    payments: await db.payment.count(),
    journalEntries: await db.journalEntry.count(),
    journalLines: await db.journalLine.count(),
  };
  console.log('Seed complete:', JSON.stringify(counts));
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
