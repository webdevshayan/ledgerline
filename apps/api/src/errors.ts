/**
 * Domain error hierarchy for the application layer (repo functions, resolvers).
 *
 * Pure engine modules (`ledger/engine.ts`, `invoices/state-machine.ts`) raise
 * their own typed errors; this module covers workflow-level failures such as
 * missing records, overpayments, and auth. Every error carries a stable
 * `code` that the GraphQL layer copies into `extensions.code`, so clients can
 * branch on codes instead of parsing messages.
 */

export type DomainErrorCode =
  | 'INVOICE_NOT_FOUND'
  | 'CUSTOMER_NOT_FOUND'
  | 'USER_NOT_FOUND'
  | 'INVALID_CREDENTIALS'
  | 'UNAUTHENTICATED'
  | 'INVALID_INVOICE_LINES'
  | 'INVALID_DATE'
  | 'INVALID_AMOUNT'
  | 'PAYMENT_EXCEEDS_BALANCE'
  | 'VOID_WITH_PAYMENTS'
  | 'PDF_NOT_READY'
  | 'EMAIL_TAKEN'
  | 'INTERNAL';

export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly details: Record<string, unknown>;

  constructor(code: DomainErrorCode, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
    this.details = details;
  }
}
