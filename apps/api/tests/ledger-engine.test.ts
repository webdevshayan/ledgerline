import { describe, expect, it } from 'vitest';
import {
  LedgerError,
  assertBalanced,
  assertTrialBalanceBalanced,
  computeTrialBalance,
  postEntry,
  type LedgerLineInput,
  type PostedEntry,
} from '../src/ledger/engine.js';

const AR: LedgerLineInput = { accountCode: '1100', accountName: 'Accounts Receivable', amountCents: 47250, direction: 'debit' };
const REVENUE: LedgerLineInput = { accountCode: '4000', accountName: 'Product Revenue', amountCents: 45000, direction: 'credit' };
const TAX: LedgerLineInput = { accountCode: '2200', accountName: 'Sales Tax Payable', amountCents: 2250, direction: 'credit' };

function balancedLines(): LedgerLineInput[] {
  return [AR, REVENUE, TAX];
}

describe('assertBalanced', () => {
  it('accepts an entry whose debits equal credits', () => {
    expect(() => assertBalanced(balancedLines())).not.toThrow();
  });

  it('rejects an empty line set', () => {
    expect(() => assertBalanced([])).toThrowError(LedgerError);
    try {
      assertBalanced([]);
      expect.unreachable('should have thrown');
    } catch (error) {
      expect((error as LedgerError).code).toBe('LEDGER_EMPTY_LINES');
    }
  });

  it('rejects an unbalanced entry with drift in the details', () => {
    const unbalanced = [AR, { ...REVENUE, amountCents: 45001 }];
    try {
      assertBalanced(unbalanced);
      expect.unreachable('should have thrown');
    } catch (error) {
      const ledgerError = error as LedgerError;
      expect(ledgerError.code).toBe('LEDGER_UNBALANCED');
      expect(ledgerError.details).toMatchObject({ debitTotalCents: 47250, creditTotalCents: 45001, driftCents: 2249 });
    }
  });

  it('rejects zero and negative amounts', () => {
    expect(() =>
      assertBalanced([
        { accountCode: '1000', accountName: 'Cash', amountCents: 0, direction: 'debit' },
        { accountCode: '1100', accountName: 'AR', amountCents: 0, direction: 'credit' },
      ]),
    ).toThrowError(LedgerError);
    expect(() =>
      assertBalanced([
        { accountCode: '1000', accountName: 'Cash', amountCents: -500, direction: 'debit' },
        { accountCode: '1100', accountName: 'AR', amountCents: -500, direction: 'credit' },
      ]),
    ).toThrowError(/positive integer/);
  });

  it('rejects non-integer cents (no floats in the ledger, ever)', () => {
    expect(() =>
      assertBalanced([
        { accountCode: '1000', accountName: 'Cash', amountCents: 10.5, direction: 'debit' },
        { accountCode: '1100', accountName: 'AR', amountCents: 10.5, direction: 'credit' },
      ]),
    ).toThrowError(LedgerError);
  });

  it('rejects NaN and Infinity amounts', () => {
    expect(() =>
      assertBalanced([
        { accountCode: '1000', accountName: 'Cash', amountCents: Number.NaN, direction: 'debit' },
        { accountCode: '1100', accountName: 'AR', amountCents: Number.NaN, direction: 'credit' },
      ]),
    ).toThrowError(LedgerError);
    expect(() =>
      assertBalanced([
        { accountCode: '1000', accountName: 'Cash', amountCents: Number.POSITIVE_INFINITY, direction: 'debit' },
        { accountCode: '1100', accountName: 'AR', amountCents: Number.POSITIVE_INFINITY, direction: 'credit' },
      ]),
    ).toThrowError(LedgerError);
  });

  it('rejects an invalid direction', () => {
    expect(() =>
      assertBalanced([
        { accountCode: '1000', accountName: 'Cash', amountCents: 100, direction: 'sideways' as never },
        { accountCode: '1100', accountName: 'AR', amountCents: 100, direction: 'sideways' as never },
      ]),
    ).toThrowError(/direction/);
  });

  it('rejects a blank account code', () => {
    expect(() =>
      assertBalanced([
        { accountCode: '  ', accountName: 'Cash', amountCents: 100, direction: 'debit' },
        { accountCode: '1100', accountName: 'AR', amountCents: 100, direction: 'credit' },
      ]),
    ).toThrowError(/accountCode/);
  });
});

describe('postEntry', () => {
  it('normalizes dates to ISO strings and computes totals', () => {
    const posted = postEntry({ date: '2026-01-12T09:00:00.000Z', memo: 'Invoice INV-2026-0002 sent', lines: balancedLines() });
    expect(posted.date).toBe('2026-01-12T09:00:00.000Z');
    expect(posted.debitTotalCents).toBe(47250);
    expect(posted.creditTotalCents).toBe(47250);
    expect(posted.memo).toBe('Invoice INV-2026-0002 sent');
    expect(posted.lines).toHaveLength(3);
  });

  it('accepts Date objects', () => {
    const posted = postEntry({ date: new Date('2026-02-01T00:00:00.000Z'), lines: balancedLines() });
    expect(posted.date).toBe('2026-02-01T00:00:00.000Z');
    expect(posted.memo).toBe('');
  });

  it('rejects an unparseable date', () => {
    try {
      postEntry({ date: 'not-a-date', lines: balancedLines() });
      expect.unreachable('should have thrown');
    } catch (error) {
      expect((error as LedgerError).code).toBe('LEDGER_INVALID_DATE');
    }
  });

  it('rejects an unbalanced entry (draft -> paid style mistakes cannot reach storage)', () => {
    expect(() => postEntry({ date: '2026-01-01', lines: [AR, REVENUE] })).toThrowError(/debits 47250c vs credits 45000c/);
  });

  it('returns an immutable struct', () => {
    const posted = postEntry({ date: '2026-01-01', lines: balancedLines() });
    expect(Object.isFrozen(posted)).toBe(true);
    expect(Object.isFrozen(posted.lines)).toBe(true);
    expect(Object.isFrozen(posted.lines[0])).toBe(true);
  });

  it('carries an optional id through unchanged', () => {
    const posted = postEntry({ date: '2026-01-01', lines: balancedLines() }, 'entry-123');
    expect(posted.id).toBe('entry-123');
  });

  it('handles a large balanced multi-line entry', () => {
    const lines: LedgerLineInput[] = [];
    for (let i = 0; i < 1000; i += 1) {
      lines.push({ accountCode: `9${String(i).padStart(3, '0')}`, accountName: `Desk ${i}`, amountCents: 1, direction: 'debit' });
      lines.push({ accountCode: '1000', accountName: 'Cash', amountCents: 1, direction: 'credit' });
    }
    const posted = postEntry({ date: '2026-03-01', lines });
    expect(posted.debitTotalCents).toBe(1000);
    expect(posted.creditTotalCents).toBe(1000);
  });
});

describe('computeTrialBalance', () => {
  const invoiceSent = postEntry({ date: '2026-01-12', memo: 'sent', lines: balancedLines() });

  const cashAr: PostedEntry = postEntry({
    date: '2026-01-20',
    memo: 'payment received',
    lines: [
      { accountCode: '1000', accountName: 'Cash', amountCents: 47250, direction: 'debit' },
      { accountCode: '1100', accountName: 'Accounts Receivable', amountCents: 47250, direction: 'credit' },
    ],
  });

  it('aggregates by account code and nets to zero', () => {
    const trial = computeTrialBalance([invoiceSent, cashAr]);
    expect(trial.rows).toEqual([
      { accountCode: '1000', accountName: 'Cash', debitCents: 47250, creditCents: 0 },
      { accountCode: '1100', accountName: 'Accounts Receivable', debitCents: 47250, creditCents: 47250 },
      { accountCode: '2200', accountName: 'Sales Tax Payable', debitCents: 0, creditCents: 2250 },
      { accountCode: '4000', accountName: 'Product Revenue', debitCents: 0, creditCents: 45000 },
    ]);
    expect(trial.debitTotalCents).toBe(trial.creditTotalCents);
    expect(trial.balanced).toBe(true);
  });

  it('sorts rows deterministically by account code', () => {
    const trial = computeTrialBalance([cashAr, invoiceSent]);
    expect(trial.rows.map((row) => row.accountCode)).toEqual(['1000', '1100', '2200', '4000']);
  });

  it('is correct for an empty entry list', () => {
    const trial = computeTrialBalance([]);
    expect(trial.rows).toEqual([]);
    expect(trial.balanced).toBe(true);
    expect(trial.debitTotalCents).toBe(0);
    expect(trial.creditTotalCents).toBe(0);
  });

  it('flags an imbalance (data corruption guard) without throwing', () => {
    const corrupted = [
      {
        date: '2026-01-12',
        lines: [
          { accountCode: '1100', accountName: 'AR', amountCents: 500, direction: 'debit' as const },
          { accountCode: '4000', accountName: 'Revenue', amountCents: 400, direction: 'credit' as const },
        ],
      },
    ];
    const trial = computeTrialBalance(corrupted);
    expect(trial.balanced).toBe(false);
    expect(trial.debitTotalCents - trial.creditTotalCents).toBe(100);
  });

  it('assertTrialBalanceBalanced throws the stable code on imbalance', () => {
    const trial = computeTrialBalance([
      {
        date: '2026-01-12',
        lines: [
          { accountCode: '1100', accountName: 'AR', amountCents: 500, direction: 'debit' as const },
          { accountCode: '4000', accountName: 'Revenue', amountCents: 400, direction: 'credit' as const },
        ],
      },
    ]);
    try {
      assertTrialBalanceBalanced(trial);
      expect.unreachable('should have thrown');
    } catch (error) {
      expect((error as LedgerError).code).toBe('LEDGER_TRIAL_BALANCE_IMBALANCE');
    }
  });

  it('passes the zero-sum check for a realistic month of activity', () => {
    const entries = [invoiceSent, cashAr];
    // A void reversal keeps the books balanced.
    entries.push(
      postEntry({
        date: '2026-01-15',
        memo: 'void reversal',
        lines: [
          { accountCode: '1100', accountName: 'Accounts Receivable', amountCents: 1000, direction: 'credit' },
          { accountCode: '4000', accountName: 'Product Revenue', amountCents: 1000, direction: 'debit' },
        ],
      }),
    );
    const trial = computeTrialBalance(entries);
    assertTrialBalanceBalanced(trial);
    expect(trial.balanced).toBe(true);
  });
});
