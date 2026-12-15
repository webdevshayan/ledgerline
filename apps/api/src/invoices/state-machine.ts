/**
 * Invoice lifecycle state machine (pure, no I/O).
 *
 * Allowed transitions:
 *   draft -> sent
 *   sent  -> paid | void
 *   paid  -> (terminal)
 *   void  -> (terminal)
 *
 * Everything else — including the tempting-but-wrong `draft -> paid` and
 * `void -> anything` — is rejected with a typed `InvalidTransitionError`
 * carrying the stable GraphQL error code `INVALID_TRANSITION`.
 */

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'void';

export const INVOICE_STATUSES: readonly InvoiceStatus[] = ['draft', 'sent', 'paid', 'void'];

/** Map of status -> statuses it may legally move to. Terminal states map to []. */
export const INVOICE_TRANSITIONS: Readonly<Record<InvoiceStatus, readonly InvoiceStatus[]>> = {
  draft: ['sent'],
  sent: ['paid', 'void'],
  paid: [],
  void: [],
};

export class InvalidTransitionError extends Error {
  readonly code = 'INVALID_TRANSITION';
  readonly from: InvoiceStatus;
  readonly to: InvoiceStatus;

  constructor(from: InvoiceStatus, to: InvoiceStatus, message?: string) {
    super(
      message ??
        `Illegal invoice transition ${from} -> ${to}. Allowed: ${
          INVOICE_TRANSITIONS[from].join(', ') || '(terminal state)'
        }.`,
    );
    this.name = 'InvalidTransitionError';
    this.from = from;
    this.to = to;
  }
}

export function isInvoiceStatus(value: string): value is InvoiceStatus {
  return (INVOICE_STATUSES as readonly string[]).includes(value);
}

/** True when `from -> to` is a legal transition. */
export function canTransition(from: InvoiceStatus, to: InvoiceStatus): boolean {
  return INVOICE_TRANSITIONS[from].includes(to);
}

/**
 * Assert `from -> to` is legal or throw `InvalidTransitionError`.
 * Every repository-level status change MUST call this — the state machine is
 * the single source of truth for the lifecycle, and the DB column only
 * records the outcome.
 */
export function assertTransition(from: InvoiceStatus, to: InvoiceStatus): void {
  if (!canTransition(from, to)) {
    throw new InvalidTransitionError(from, to);
  }
}

/** Statuses an invoice may legally move to next (empty for terminal states). */
export function allowedNextStatuses(from: InvoiceStatus): readonly InvoiceStatus[] {
  return INVOICE_TRANSITIONS[from];
}
