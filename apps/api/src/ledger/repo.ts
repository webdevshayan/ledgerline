/**
 * Prisma-backed persistence for the ledger. This is the ONLY module that
 * converts domain line structs into database rows; all of its validation
 * logic delegates to the pure engine in `./engine.ts`.
 *
 * Posting pattern: every journal entry is created with a single nested-write
 * `journalEntry.create({ data: { ..., lines: { create: [...] } } })` so an
 * entry and its lines are inserted atomically. Higher-level workflows
 * (`sendInvoice`, `recordPayment`) wrap status changes + postings in an
 * interactive transaction.
 */

import { Prisma, PrismaClient } from '@prisma/client';
import {
  LedgerError,
  assertTrialBalanceBalanced,
  computeTrialBalance,
  postEntry,
  type LedgerLineInput,
  type PostedEntry,
  type TrialBalance,
} from './engine.js';

/** Chart-of-accounts codes used by the invoicing workflow. */
export const ACCOUNT_CODES = {
  cash: '1000',
  accountsReceivable: '1100',
  salesTaxPayable: '2200',
  productRevenue: '4000',
} as const;

export type DbClient = PrismaClient | Prisma.TransactionClient;

export interface PostJournalEntryInput {
  date: string | Date;
  memo: string;
  /** Audit trace, e.g. "invoice:INV-2026-0002:sent". */
  source?: string;
  lines: readonly LedgerLineInput[];
}

export interface PostedJournalEntry extends PostedEntry {
  id: string;
}

/** Resolve account codes to ids; throws `LEDGER_UNKNOWN_ACCOUNT` on a gap. */
async function resolveAccountIds(db: DbClient, codes: readonly string[]): Promise<Map<string, string>> {
  const unique = [...new Set(codes)];
  const accounts = await db.account.findMany({ where: { code: { in: unique } } });
  const byCode = new Map(accounts.map((a) => [a.code, a.id]));
  for (const code of unique) {
    if (!byCode.has(code)) {
      throw new LedgerError('LEDGER_UNKNOWN_ACCOUNT', `Account code ${code} is not in the chart of accounts.`, {
        accountCode: code,
      });
    }
  }
  return byCode;
}

/**
 * Validate with the pure engine, then persist entry + lines atomically.
 * Returns the posted struct including the database id.
 */
export async function postJournalEntry(db: DbClient, input: PostJournalEntryInput): Promise<PostedJournalEntry> {
  const posted = postEntry({ date: input.date, memo: input.memo, lines: input.lines });
  const accountIds = await resolveAccountIds(db, input.lines.map((l) => l.accountCode));

  const created = await db.journalEntry.create({
    data: {
      date: new Date(posted.date),
      memo: posted.memo,
      source: input.source ?? null,
      lines: {
        create: input.lines.map((line) => ({
          accountId: accountIds.get(line.accountCode) as string,
          amountCents: line.amountCents,
          direction: line.direction,
        })),
      },
    },
    include: { lines: { include: { account: true } } },
  });

  return {
    id: created.id,
    date: created.date.toISOString(),
    memo: created.memo,
    lines: created.lines.map((line) => ({
      accountCode: line.account.code,
      accountName: line.account.name,
      amountCents: line.amountCents,
      direction: line.direction,
    })),
    debitTotalCents: posted.debitTotalCents,
    creditTotalCents: posted.creditTotalCents,
  };
}

/**
 * Journal lines for "invoice sent": debit AR for the invoice total, credit
 * Revenue for the subtotal and Sales Tax Payable for the tax (tax line is
 * omitted when zero, since zero-value lines are invalid in the engine).
 */
export function buildInvoiceSentLines(input: {
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
}): LedgerLineInput[] {
  const lines: LedgerLineInput[] = [
    {
      accountCode: ACCOUNT_CODES.accountsReceivable,
      accountName: 'Accounts Receivable',
      amountCents: input.totalCents,
      direction: 'debit',
    },
    {
      accountCode: ACCOUNT_CODES.productRevenue,
      accountName: 'Product Revenue',
      amountCents: input.subtotalCents,
      direction: 'credit',
    },
  ];
  if (input.taxCents > 0) {
    lines.push({
      accountCode: ACCOUNT_CODES.salesTaxPayable,
      accountName: 'Sales Tax Payable',
      amountCents: input.taxCents,
      direction: 'credit',
    });
  }
  return lines;
}

/** Journal lines for "payment received": debit Cash, credit AR. */
export function buildPaymentLines(amountCents: number): LedgerLineInput[] {
  return [
    {
      accountCode: ACCOUNT_CODES.cash,
      accountName: 'Cash',
      amountCents,
      direction: 'debit',
    },
    {
      accountCode: ACCOUNT_CODES.accountsReceivable,
      accountName: 'Accounts Receivable',
      amountCents,
      direction: 'credit',
    },
  ];
}

/**
 * Load journal entries (optionally up to an `asOf` date) and compute a trial
 * balance via the pure engine. The zero-sum check runs before returning.
 */
export async function trialBalance(db: PrismaClient, asOf?: Date): Promise<TrialBalance> {
  const entries = await db.journalEntry.findMany({
    where: asOf ? { date: { lte: asOf } } : undefined,
    include: { lines: { include: { account: true } } },
    orderBy: { date: 'asc' },
  });

  const postedLike = entries.map((entry) => ({
    date: entry.date,
    lines: entry.lines.map((line) => ({
      accountCode: line.account.code,
      accountName: line.account.name,
      amountCents: line.amountCents,
      direction: line.direction,
    })),
  }));

  const trialBalance = computeTrialBalance(postedLike);
  assertTrialBalanceBalanced(trialBalance);
  return trialBalance;
}
