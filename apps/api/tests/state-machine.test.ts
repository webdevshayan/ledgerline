import { describe, expect, it } from 'vitest';
import {
  INVOICE_STATUSES,
  INVOICE_TRANSITIONS,
  InvalidTransitionError,
  allowedNextStatuses,
  assertTransition,
  canTransition,
  isInvoiceStatus,
  type InvoiceStatus,
} from '../src/invoices/state-machine.js';

describe('invoice state machine', () => {
  const allStatuses = INVOICE_STATUSES;
  const legalPairs: Array<[InvoiceStatus, InvoiceStatus]> = [
    ['draft', 'sent'],
    ['sent', 'paid'],
    ['sent', 'void'],
  ];

  it('exposes exactly the documented lifecycle', () => {
    expect(legalPairs).toHaveLength(3);
    for (const [from, to] of legalPairs) {
      expect(canTransition(from, to)).toBe(true);
      expect(() => assertTransition(from, to)).not.toThrow();
    }
  });

  it('rejects every illegal transition with a stable code', () => {
    let illegalCount = 0;
    for (const from of allStatuses) {
      for (const to of allStatuses) {
        const isLegal = legalPairs.some(([f, t]) => f === from && t === to);
        expect(canTransition(from, to)).toBe(isLegal);
        if (!isLegal) {
          illegalCount += 1;
          try {
            assertTransition(from, to);
            expect.unreachable(`${from} -> ${to} should have thrown`);
          } catch (error) {
            expect(error).toBeInstanceOf(InvalidTransitionError);
            const invalid = error as InvalidTransitionError;
            expect(invalid.code).toBe('INVALID_TRANSITION');
            expect(invalid.from).toBe(from);
            expect(invalid.to).toBe(to);
            expect(invalid.message).toContain(`${from} -> ${to}`);
          }
        }
      }
    }
    // 4 statuses * 4 targets = 16 pairs; 3 legal -> 13 illegal.
    expect(illegalCount).toBe(13);
  });

  it('rejects the classic draft -> paid shortcut explicitly', () => {
    expect(() => assertTransition('draft', 'paid')).toThrowError(/draft -> paid/);
  });

  it('rejects void -> anything and paid -> anything (terminal states)', () => {
    for (const terminal of ['paid', 'void'] as const) {
      expect(allowedNextStatuses(terminal)).toEqual([]);
      for (const target of allStatuses) {
        expect(canTransition(terminal, target)).toBe(false);
      }
    }
  });

  it('rejects self-transitions (no status re-assert)', () => {
    for (const status of allStatuses) {
      expect(canTransition(status, status)).toBe(false);
    }
  });

  it('allowedNextStatuses matches the transition table', () => {
    expect(allowedNextStatuses('draft')).toEqual(['sent']);
    expect(allowedNextStatuses('sent')).toEqual(['paid', 'void']);
    expect(allowedNextStatuses('paid')).toEqual([]);
    expect(allowedNextStatuses('void')).toEqual([]);
  });

  it('keeps the table exhaustive over all statuses', () => {
    expect(Object.keys(INVOICE_TRANSITIONS).sort()).toEqual([...allStatuses].sort());
    for (const status of allStatuses) {
      for (const next of INVOICE_TRANSITIONS[status]) {
        expect(allStatuses).toContain(next);
      }
    }
  });

  it('isInvoiceStatus guards unknown strings', () => {
    for (const status of allStatuses) {
      expect(isInvoiceStatus(status)).toBe(true);
    }
    expect(isInvoiceStatus('archived')).toBe(false);
    expect(isInvoiceStatus('')).toBe(false);
    expect(isInvoiceStatus('DRAFT')).toBe(false);
  });
});
