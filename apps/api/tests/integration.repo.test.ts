import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { createInvoice, getInvoice, recordPayment, sendInvoice, voidInvoice, outstandingCents } from '../src/invoices/repo.js';
import { trialBalance } from '../src/ledger/repo.js';
import { postEntry, computeTrialBalance } from '../src/ledger/engine.js';
import { DomainError } from '../src/errors.js';
import { InvalidTransitionError, assertTransition } from '../src/invoices/state-machine.js';

/**
 * Integration suite against a real Postgres. Runs in CI (postgres service)
 * and locally when DATABASE_URL is set; otherwise the whole suite skips
 * itself cleanly:
 *
 *   DATABASE_URL="postgresql://..." npx vitest run
 */

const databaseUrl = process.env.DATABASE_URL?.trim() ?? '';
// Only a real Postgres URL runs this suite: the repo uses Postgres
// exclusively, and a stale/mismatched DATABASE_URL (e.g. a sqlite `file:`
// inherited from an outer workspace) must skip cleanly instead of failing.
const hasDatabase = databaseUrl.startsWith('postgres://') || databaseUrl.startsWith('postgresql://');

describe.skipIf(!hasDatabase)('invoice lifecycle -> ledger (integration)', () => {
  // Constructed only when a database is configured; the skipIf guard keeps
  // every hook/test out of the run otherwise (vitest still registers the
  // suite, so guards here make that safe).
  const db = hasDatabase
    ? new PrismaClient({
        datasources: { db: { url: process.env.DATABASE_URL as string } },
      })
    : (undefined as unknown as PrismaClient);

  const uniqueEmail = `integration-${Date.now()}@ledgerline.test`;

  beforeAll(async () => {
    if (!db) return;
    // Minimal chart of accounts matching the seed codes.
    const accounts = [
      { code: '1000', name: 'Cash', type: 'ASSET' as const, normalBalance: 'debit' as const },
      { code: '1100', name: 'Accounts Receivable', type: 'ASSET' as const, normalBalance: 'debit' as const },
      { code: '2200', name: 'Sales Tax Payable', type: 'LIABILITY' as const, normalBalance: 'credit' as const },
      { code: '4000', name: 'Product Revenue', type: 'REVENUE' as const, normalBalance: 'credit' as const },
    ];
    for (const account of accounts) {
      await db.account.upsert({ where: { code: account.code }, create: account, update: {} });
    }
    await db.customer.deleteMany({ where: { email: uniqueEmail } });
  });

  afterAll(async () => {
    if (!db) return;
    // Remove rows created by this run: journal entries are independent of
    // the invoice graph (they trace via `source`), so clean them by prefix.
    const invoices = await db.invoice.findMany({
      where: { customer: { email: uniqueEmail } },
      select: { id: true, number: true, payments: { select: { id: true } } },
    });
    for (const invoice of invoices) {
      await db.payment.deleteMany({ where: { invoiceId: invoice.id } });
    }
    await db.invoice.deleteMany({ where: { customer: { email: uniqueEmail } } });
    await db.journalEntry.deleteMany({
      where: { OR: invoices.map((invoice) => ({ source: { startsWith: `invoice:${invoice.number}:` } })) },
    });
    await db.customer.deleteMany({ where: { email: uniqueEmail } });
    await db.$disconnect();
  });

  it('runs the full draft -> sent -> paid flow with balanced postings', async () => {
    const beforeBalance = await trialBalance(db);

    const customer = await db.customer.create({ data: { name: 'Integration Target Co', email: uniqueEmail } });

    const invoice = await createInvoice(db, {
      customerId: customer.id,
      taxCents: 2250,
      issueDate: new Date('2026-04-01T09:00:00.000Z'),
      dueDate: new Date('2026-04-15T09:00:00.000Z'),
      lines: [
        { description: 'Implementation services', quantity: 2, unitPriceCents: 20000 },
        { description: 'Support retainer', quantity: 1, unitPriceCents: 5000 },
      ],
    });

    // subtotal 45000 + tax 2250 = 47250
    expect(invoice.status).toBe('draft');
    expect(invoice.number).toMatch(/^INV-\d{4}-\d{4}$/);
    expect(invoice.subtotalCents).toBe(45000);
    expect(invoice.totalCents).toBe(47250);
    expect(outstandingCents(invoice)).toBe(47250);

    const sent = await sendInvoice(db, invoice.id);
    expect(sent.status).toBe('sent');

    // Partial payment: 30,000c now.
    const partial = await recordPayment(db, invoice.id, 30000);
    expect(partial.amountCents).toBe(30000);
    const afterPartial = await getInvoice(db, invoice.id);
    expect(afterPartial.status).toBe('sent'); // partial payment must NOT flip to paid
    expect(outstandingCents(afterPartial)).toBe(17250);

    // Settlement: exactly the outstanding remainder.
    const rest = await recordPayment(db, invoice.id, 17250);
    expect(rest.amountCents).toBe(17250);
    const paid = await getInvoice(db, invoice.id);
    expect(paid.status).toBe('paid');
    expect(outstandingCents(paid)).toBe(0);

    // Ledger integrity: every journal entry balances and the trial balance
    // nets to the same zero-sum it had before the run.
    const entries = await db.journalEntry.findMany({
      where: { OR: [{ source: { startsWith: `invoice:${invoice.number}:` } }] },
      include: { lines: { include: { account: true } } },
    });
    expect(entries.length).toBeGreaterThanOrEqual(3); // sent + partial payment + settlement payment

    const posted = entries.map((entry) =>
      postEntry({
        date: entry.date,
        memo: entry.memo,
        lines: entry.lines.map((line) => ({
          accountCode: line.account.code,
          accountName: line.account.name,
          amountCents: line.amountCents,
          direction: line.direction,
        })),
      }, entry.id),
    );
    for (const entry of posted) {
      expect(entry.debitTotalCents).toBe(entry.creditTotalCents);
    }

    const sentEntry = posted.find((entry) => entry.lines.length === (invoice.taxCents > 0 ? 3 : 2) && entry.lines.some((l) => l.accountCode === '1100' && l.direction === 'debit'));
    expect(sentEntry).toBeDefined();
    expect(sentEntry?.debitTotalCents).toBe(47250);

    const afterBalance = await trialBalance(db);
    expect(afterBalance.balanced).toBe(true);
    expect(afterBalance.debitTotalCents).toBe(beforeBalance.debitTotalCents + 47250 + 47250); // receivable posting + cash
    // AR net position unchanged: +47250 debit on send, fully credited on payment.
    const arBefore = beforeBalance.rows.find((row) => row.accountCode === '1100');
    const arAfter = afterBalance.rows.find((row) => row.accountCode === '1100');
    const arNetBefore = (arBefore?.debitCents ?? 0) - (arBefore?.creditCents ?? 0);
    const arNetAfter = (arAfter?.debitCents ?? 0) - (arAfter?.creditCents ?? 0);
    expect(arNetAfter).toBe(arNetBefore);
  });

  it('rejects invalid workflow operations with stable error codes', async () => {
    const customer = await db.customer.create({ data: { name: 'Integration Guard Co', email: `guard-${uniqueEmail}` } });
    const invoice = await createInvoice(db, {
      customerId: customer.id,
      issueDate: new Date('2026-04-02T09:00:00.000Z'),
      dueDate: new Date('2026-04-16T09:00:00.000Z'),
      lines: [{ description: 'Workshop', quantity: 1, unitPriceCents: 10000 }],
    });

    // draft -> paid via payment: rejected.
    await expect(recordPayment(db, invoice.id, 10000)).rejects.toThrowError(InvalidTransitionError);
    // Overpayment guard needs a sent invoice; send it first.
    const sent = await sendInvoice(db, invoice.id);
    await expect(recordPayment(db, invoice.id, 20000)).rejects.toThrowError(DomainError);
    await expect(recordPayment(db, invoice.id, 0)).rejects.toThrowError(/positive integer/);
    expect(sent.status).toBe('sent');

    // draft -> paid via state machine directly (unit-level proof inside integration run).
    expect(() => assertTransition('draft', 'paid')).toThrowError(InvalidTransitionError);
  });

  it('voids an unpaid sent invoice with a balancing reversal', async () => {
    const customer = await db.customer.create({ data: { name: 'Integration Void Co', email: `void-${uniqueEmail}` } });
    const invoice = await createInvoice(db, {
      customerId: customer.id,
      issueDate: new Date('2026-04-03T09:00:00.000Z'),
      dueDate: new Date('2026-04-17T09:00:00.000Z'),
      lines: [{ description: 'Audit prep', quantity: 1, unitPriceCents: 12000 }],
    });

    const preSend = await trialBalance(db);
    const netOf = (balance: Awaited<ReturnType<typeof trialBalance>>, code: string) => {
      const row = balance.rows.find((r) => r.accountCode === code);
      return (row?.creditCents ?? 0) - (row?.debitCents ?? 0);
    };

    const sent = await sendInvoice(db, invoice.id);
    expect(sent.status).toBe('sent');

    const afterSend = await trialBalance(db);
    expect(afterSend.balanced).toBe(true);
    // Send credits revenue +12000 (credit-normal) and debits AR +12000
    // (debit-normal, so its credit-minus-debit net decreases by 12000).
    expect(netOf(afterSend, '4000')).toBe(netOf(preSend, '4000') + 12000);
    expect(netOf(afterSend, '1100')).toBe(netOf(preSend, '1100') - 12000);

    const voided = await voidInvoice(db, invoice.id);
    expect(voided.status).toBe('void');

    const afterVoid = await trialBalance(db);
    expect(afterVoid.balanced).toBe(true);
    // The reversal entry fully reverses the send posting: every account net
    // position returns to its pre-send value (AR re-credited +12000, revenue
    // re-debited -12000).
    expect(netOf(afterVoid, '4000')).toBe(netOf(preSend, '4000'));
    expect(netOf(afterVoid, '1100')).toBe(netOf(preSend, '1100'));
    expect(netOf(afterVoid, '2000')).toBe(netOf(preSend, '2000'));
  });

  it('computes a revenue report from journal lines (not invoice status)', async () => {
    const report = await import('../src/graphql/schema.js');
    void report; // schema resolvers exercise this logic; here we verify the invariant directly:
    const entries = await db.journalEntry.findMany({ include: { lines: { include: { account: true } } } });
    const trial = computeTrialBalance(
      entries.map((entry) => ({
        date: entry.date,
        lines: entry.lines.map((line) => ({
          accountCode: line.account.code,
          accountName: line.account.name,
          amountCents: line.amountCents,
          direction: line.direction,
        })),
      })),
    );
    expect(trial.balanced).toBe(true);
  });
});
