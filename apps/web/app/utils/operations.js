/**
 * GraphQL operation documents used by the Ledgerline web app.
 * Field selections mirror apps/api/src/graphql/schema.ts exactly.
 */

export const CUSTOMERS_QUERY = `query CustomersQuery {
  customers { id name email createdAt invoices { id number status totalCents outstandingCents } }
}`;

export const INVOICES_QUERY = `query InvoicesQuery($status: InvoiceStatus) {
  invoices(status: $status) {
    id number status issueDate dueDate subtotalCents taxCents totalCents outstandingCents pdfUrl
    customer { id name email }
    payments { id amountCents receivedAt }
  }
}`;

export const INVOICE_QUERY = `query InvoiceQuery($id: ID!) {
  invoice(id: $id) {
    id number status issueDate dueDate subtotalCents taxCents totalCents outstandingCents pdfUrl
    customer { id name email }
    lines { id description quantity unitPriceCents amountCents }
    payments { id amountCents receivedAt }
  }
}`;

export const REVENUE_REPORT_QUERY = `query RevenueReportQuery($from: Date!, $to: Date!) {
  revenueReport(from: $from, to: $to) { from to revenueCents taxPayableCents invoiceCount paidInvoiceCount }
}`;

export const TRIAL_BALANCE_QUERY = `query TrialBalanceQuery {
  trialBalance { rows { accountCode accountName debitCents creditCents } debitTotalCents creditTotalCents balanced }
}`;

export const CREATE_CUSTOMER_MUTATION = `mutation CreateCustomerMutation($input: CustomerInput!) {
  createCustomer(input: $input) { id name email createdAt }
}`;

export const CREATE_INVOICE_MUTATION = `mutation CreateInvoiceMutation($input: InvoiceInput!) {
  createInvoice(input: $input) { id number status totalCents }
}`;

export const SEND_INVOICE_MUTATION = `mutation SendInvoiceMutation($id: ID!) {
  sendInvoice(id: $id) { id status }
}`;

export const VOID_INVOICE_MUTATION = `mutation VoidInvoiceMutation($id: ID!) {
  voidInvoice(id: $id) { id status }
}`;

export const RECORD_PAYMENT_MUTATION = `mutation RecordPaymentMutation($invoiceId: ID!, $amountCents: Int!) {
  recordPayment(invoiceId: $invoiceId, amountCents: $amountCents) { id amountCents receivedAt }
}`;

export const REQUEST_PDF_MUTATION = `mutation RequestPdfMutation($id: ID!) {
  requestInvoicePdf(id: $id) { ready url pdfKey }
}`;
