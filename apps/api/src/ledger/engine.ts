/**
 * Pure double-entry ledger engine.
 *
 * This module is the intellectual core of Ledgerline. It has exactly two
 * rules that make it trustworthy:
 *
 * 1. It is PURE — no Prisma, no Fastify, no I/O, no clock, no randomness.
 *    Every function here is a deterministic transformation of typed structs,
 *    so it can be unit-tested exhaustively and reused by the seed script,
 *    the repository layer, and (in principle) a future Elixir port.
 * 2. It ENFORCES the accounting invariant at the boundary — an entry cannot
 *    be constructed through this module unless debits equal credits and every
 *    line carries a positive integer amount.
 *
 * Money is always integer cents. Floats never touch the ledger.
 */

export type LedgerDirection = 'debit' | 'credit';

/** Input line as accepted by `assertBalanced` / `postEntry`. */
export interface LedgerLineInput {
  /** Chart-of-accounts code, e.g. "1100" for Accounts Receivable. */
  accountCode: string;
  /** Human-readable account name; carried through to postings/reports. */
  accountName: string;
  /** Positive integer amount in cents. */
  amountCents: number;
  direction: LedgerDirection;
}

/** Input for a journal entry. */
export interface LedgerEntryInput {
  /** ISO-8601 date or `Date`. Normalized to an ISO string when posted. */
  date: string | Date;
  memo?: string;
  lines: readonly LedgerLineInput[];
}

/** A validated, immutable posted line. */
export interface PostedLine {
  readonly accountCode: string;
  readonly accountName: string;
  readonly amountCents: number;
  readonly direction: LedgerDirection;
}

/** A validated, immutable posted entry. */
export interface PostedEntry {
  readonly id?: string;
  readonly date: string;
  readonly memo: string;
  readonly lines: readonly PostedLine[];
  readonly debitTotalCents: number;
  readonly creditTotalCents: number;
}

/** One row of a trial balance report. */
export interface TrialBalanceRow {
  accountCode: string;
  accountName: string;
  debitCents: number;
  creditCents: number;
}

/** Aggregated trial balance with a zero-sum integrity verdict. */
export interface TrialBalance {
  readonly rows: readonly TrialBalanceRow[];
  readonly debitTotalCents: number;
  readonly creditTotalCents: number;
  /** True when total debits equal total credits across all rows. */
  readonly balanced: boolean;
}

/** Stable machine-readable error codes surfaced through GraphQL `extensions.code`. */
export type LedgerErrorCode =
  | 'LEDGER_EMPTY_LINES'
  | 'LEDGER_INVALID_AMOUNT'
  | 'LEDGER_INVALID_DIRECTION'
  | 'LEDGER_UNBALANCED'
  | 'LEDGER_INVALID_DATE'
  | 'LEDGER_UNKNOWN_ACCOUNT'
  | 'LEDGER_TRIAL_BALANCE_IMBALANCE';

export class LedgerError extends Error {
  readonly code: LedgerErrorCode;
  readonly details: Record<string, unknown>;

  constructor(code: LedgerErrorCode, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.name = 'LedgerError';
    this.code = code;
    this.details = details;
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isDirection(value: unknown): value is LedgerDirection {
  return value === 'debit' || value === 'credit';
}

/** Integer cents, strictly positive. `0` is a no-op line and is rejected. */
function isPositiveIntCents(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

/**
 * Validate a set of lines for one journal entry.
 *
 * Throws `LedgerError` with a stable code on any violation:
 * - `LEDGER_EMPTY_LINES` — no lines at all.
 * - `LEDGER_INVALID_DIRECTION` — direction is not `debit`/`credit`.
 * - `LEDGER_INVALID_AMOUNT` — amount missing, non-integer, or <= 0.
 * - `LEDGER_UNBALANCED` — total debits !== total credits (details carry both
 *   totals so callers/logs can show the drift in cents).
 */
export function assertBalanced(lines: readonly LedgerLineInput[]): void {
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new LedgerError('LEDGER_EMPTY_LINES', 'A journal entry requires at least one line.');
  }

  let debitTotalCents = 0;
  let creditTotalCents = 0;

  for (const [index, line] of lines.entries()) {
    if (!isDirection(line.direction)) {
      throw new LedgerError(
        'LEDGER_INVALID_DIRECTION',
        `Line ${index}: direction must be "debit" or "credit".`,
        { index, direction: line.direction },
      );
    }
    if (!isPositiveIntCents(line.amountCents)) {
      throw new LedgerError(
        'LEDGER_INVALID_AMOUNT',
        `Line ${index}: amountCents must be a positive integer (got ${String(line.amountCents)}).`,
        { index, amountCents: line.amountCents },
      );
    }
    if (!isNonEmptyString(line.accountCode)) {
      throw new LedgerError(
        'LEDGER_INVALID_AMOUNT', // amounts/account refs share the same class of user error
        `Line ${index}: accountCode is required.`,
        { index, accountCode: line.accountCode },
      );
    }
    if (line.direction === 'debit') {
      debitTotalCents += line.amountCents;
    } else {
      creditTotalCents += line.amountCents;
    }
  }

  if (debitTotalCents !== creditTotalCents) {
    throw new LedgerError(
      'LEDGER_UNBALANCED',
      `Entry does not balance: debits ${debitTotalCents}c vs credits ${creditTotalCents}c.`,
      { debitTotalCents, creditTotalCents, driftCents: debitTotalCents - creditTotalCents },
    );
  }
}

function normalizeDate(input: string | Date): string {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) {
      throw new LedgerError('LEDGER_INVALID_DATE', 'Entry date is an invalid Date object.');
    }
    return input.toISOString();
  }
  if (!isNonEmptyString(input)) {
    throw new LedgerError('LEDGER_INVALID_DATE', 'Entry date is required.');
  }
  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    throw new LedgerError('LEDGER_INVALID_DATE', `Entry date is not parseable: "${input}".`, {
      date: input,
    });
  }
  return parsed.toISOString();
}

/**
 * Validate and normalize a journal entry. Returns an immutable struct with
 * computed debit/credit totals. This is the ONLY sanctioned way to build an
 * entry in Ledgerline — persistence layers call this before writing rows.
 */
export function postEntry(input: LedgerEntryInput, id?: string): PostedEntry {
  assertBalanced(input.lines);

  const lines: PostedLine[] = input.lines.map((line) => ({
    accountCode: line.accountCode,
    accountName: line.accountName,
    amountCents: line.amountCents,
    direction: line.direction,
  }));

  let debitTotalCents = 0;
  let creditTotalCents = 0;
  for (const line of lines) {
    if (line.direction === 'debit') debitTotalCents += line.amountCents;
    else creditTotalCents += line.amountCents;
  }

  const posted: PostedEntry = Object.freeze({
    ...(id === undefined ? {} : { id }),
    date: normalizeDate(input.date),
    memo: input.memo ?? '',
    lines: Object.freeze(lines.map((line) => Object.freeze(line))),
    debitTotalCents,
    creditTotalCents,
  });
  return posted;
}

/**
 * Aggregate posted entries into a trial balance, one row per account code,
 * sorted by account code for deterministic output.
 *
 * Accepts any struct shaped like `PostedEntry` (including DB-hydrated rows),
 * which keeps this function usable without importing persistence types.
 */
export function computeTrialBalance(
  entries: readonly {
    readonly date: string | Date;
    readonly lines: readonly {
      readonly accountCode: string;
      readonly accountName: string;
      readonly amountCents: number;
      readonly direction: LedgerDirection;
    }[];
  }[],
): TrialBalance {
  const byAccount = new Map<string, TrialBalanceRow>();

  for (const entry of entries) {
    for (const line of entry.lines) {
      const row =
        byAccount.get(line.accountCode) ??
        ({ accountCode: line.accountCode, accountName: line.accountName, debitCents: 0, creditCents: 0 } as TrialBalanceRow);
      if (line.direction === 'debit') row.debitCents += line.amountCents;
      else row.creditCents += line.amountCents;
      byAccount.set(line.accountCode, row);
    }
  }

  const rows = [...byAccount.values()].sort((a, b) => a.accountCode.localeCompare(b.accountCode));

  let debitTotalCents = 0;
  let creditTotalCents = 0;
  for (const row of rows) {
    debitTotalCents += row.debitCents;
    creditTotalCents += row.creditCents;
  }

  return {
    rows: Object.freeze(rows),
    debitTotalCents,
    creditTotalCents,
    balanced: debitTotalCents === creditTotalCents,
  };
}

/**
 * Defensive zero-sum check for a computed trial balance. Balanced postings
 * always produce a balanced trial balance; an imbalance here indicates a
 * data-integrity problem (direct DB writes, partial hydration) and must be
 * loud, not silent.
 */
export function assertTrialBalanceBalanced(trialBalance: TrialBalance): void {
  if (!trialBalance.balanced) {
    throw new LedgerError(
      'LEDGER_TRIAL_BALANCE_IMBALANCE',
      `Trial balance is off by ${trialBalance.debitTotalCents - trialBalance.creditTotalCents}c.`,
      {
        debitTotalCents: trialBalance.debitTotalCents,
        creditTotalCents: trialBalance.creditTotalCents,
      },
    );
  }
}
