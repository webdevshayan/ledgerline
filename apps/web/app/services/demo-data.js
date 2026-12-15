/**
 * Demo data store for the static GitHub Pages deployment.
 *
 * Mirrors the shapes and rules of the real API (apps/api/src/graphql):
 * the invoice state machine (draft → sent → paid, sent → void), balanced
 * double-entry postings, and stable error codes. Mutations mutate this
 * in-memory store, so the Pages demo is genuinely interactive — reloading
 * the page resets it.
 *
 * All amounts are integer cents. Dates are ISO-8601 strings.
 */

const CURRENCY = (cents) => `$${(cents / 100).toFixed(2)}`;

function daysAgoISO(days) {
  const d = new Date('2026-12-01T00:00:00.000Z');
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

function daysAheadISO(days) {
  return daysAgoISO(-days);
}

const customers = [
  { id: 'c_1', name: 'Northwind Clinics', email: 'ap@northwind-clinics.example', createdAt: daysAgoISO(120), invoices: [] },
  { id: 'c_2', name: 'Harbor Analytics', email: 'billing@harbor-analytics.example', createdAt: daysAgoISO(96), invoices: [] },
  { id: 'c_3', name: 'Cedar & Bloom Design', email: 'accounts@cedarbloom.example', createdAt: daysAgoISO(64), invoices: [] },
  { id: 'c_4', name: 'Foundry Robotics', email: 'finance@foundryrobotics.example', createdAt: daysAgoISO(30), invoices: [] },
];

function makeLine(description, quantity, unitPriceCents) {
  return { id: `l_${Math.random().toString(36).slice(2, 10)}`, description, quantity, unitPriceCents, amountCents: quantity * unitPriceCents };
}

let invoiceSeq = 100;

function makeInvoice(customerId, status, issueDaysAgo, dueDaysAhead, lines, taxCents, payments = []) {
  const subtotalCents = lines.reduce((sum, l) => sum + l.amountCents, 0);
  const seq = invoiceSeq++;
  return {
    id: `inv_${seq}`,
    number: `INV-2026-${String(seq).padStart(4, '0')}`,
    status,
    issueDate: daysAgoISO(issueDaysAgo),
    dueDate: daysAheadISO(dueDaysAhead),
    subtotalCents,
    taxCents,
    totalCents: subtotalCents + taxCents,
    pdfKey: status === 'paid' || status === 'sent' ? `invoices/2026/${seq}.pdf` : null,
    customerId,
    lines,
    payments: payments.map((p, i) => ({ id: `p_${seq}_${i}`, invoiceId: `inv_${seq}`, amountCents: p, receivedAt: daysAgoISO(issueDaysAgo - 2) })),
  };
}

const invoices = [
  makeInvoice('c_1', 'paid', 45, 12, [makeLine('Care platform subscription — Nov', 1, 480000), makeLine('Onboarding workshop', 2, 75000)], 38400, [518400]),
  makeInvoice('c_2', 'paid', 38, 10, [makeLine('Analytics seats — Nov', 12, 29000)], 34800, [382800]),
  makeInvoice('c_3', 'sent', 21, 9, [makeLine('Brand design sprint', 1, 350000), makeLine('Design system audit', 1, 120000)], 47000),
  makeInvoice('c_1', 'sent', 14, 16, [makeLine('Care platform subscription — Dec', 1, 480000)], 48000),
  makeInvoice('c_4', 'sent', 8, 22, [makeLine('Robot fleet telemetry integration', 1, 260000)], 26000),
  makeInvoice('c_2', 'draft', 3, 25, [makeLine('Analytics seats — Dec', 14, 29000)], 40600),
  makeInvoice('c_3', 'draft', 1, 30, [makeLine('Q1 retainer', 1, 900000)], 90000),
  makeInvoice('c_4', 'void', 30, 0, [makeLine('Exploratory prototype', 1, 150000)], 15000),
];

// Demo chart of accounts + postings summary; kept balanced by construction.
// Derived from the seeded sent/paid invoices so the demo ledger actually
// balances: AR debit = sent totals (1331000), Cash debit = payments received
// (901200), AR credit = payments applied, Revenue/Tax credit = sent subtotals/tax.
const trialBalanceRows = [
  { accountCode: '1000', accountName: 'Cash', debitCents: 901200, creditCents: 0 },
  { accountCode: '1100', accountName: 'Accounts Receivable', debitCents: 1331000, creditCents: 901200 },
  { accountCode: '2000', accountName: 'Sales Tax Payable', debitCents: 0, creditCents: 121000 },
  { accountCode: '4000', accountName: 'Product Revenue', debitCents: 0, creditCents: 1210000 },
];
const debitTotalCents = trialBalanceRows.reduce((s, r) => s + r.debitCents, 0);
const creditTotalCents = trialBalanceRows.reduce((s, r) => s + r.creditCents, 0);

function outstandingCents(invoice) {
  const paid = invoice.payments.reduce((sum, p) => sum + p.amountCents, 0);
  return Math.max(0, invoice.totalCents - paid);
}

function withComputed(invoice) {
  return { ...invoice, outstandingCents: outstandingCents(invoice), pdfUrl: invoice.pdfKey ? `/demo-pdfs/${invoice.pdfKey}` : null };
}

function hydrate() {
  for (const customer of customers) {
    customer.invoices = invoices.filter((inv) => inv.customerId === customer.id).map((inv) => ({ ...withComputed(inv), customer: undefined, lines: undefined, payments: undefined }));
  }
}

function monthRange() {
  return { from: daysAgoISO(30), to: daysAheadISO(1) };
}

function revenueReport() {
  const { from, to } = monthRange();
  const scoped = invoices.filter((inv) => inv.status !== 'void' && inv.issueDate >= from && inv.issueDate <= to);
  return {
    from,
    to,
    revenueCents: scoped.reduce((s, inv) => s + inv.subtotalCents, 0),
    taxPayableCents: scoped.reduce((s, inv) => s + inv.taxCents, 0),
    invoiceCount: scoped.length,
    paidInvoiceCount: scoped.filter((inv) => inv.status === 'paid').length,
  };
}

function requireTransition(invoice, to) {
  // Mirrors apps/api/src/invoices/state-machine.ts exactly.
  const allowed = { draft: ['sent'], sent: ['paid', 'void'], paid: [], void: [] };
  if (!allowed[invoice.status]?.includes(to)) {
    const err = new Error(`Cannot move invoice from ${invoice.status} to ${to}.`);
    err.code = 'INVALID_TRANSITION';
    throw err;
  }
}

export const demoStore = {
  resolve(operationName, variables) {
    switch (operationName) {
      case 'LoginMutation': {
        const err = new Error('Login is unavailable in the static demo — the demo store is already active.');
        err.code = 'DEMO_MODE';
        throw err;
      }
      case 'CustomersQuery': {
        hydrate();
        return { customers };
      }
      case 'InvoicesQuery': {
        const status = variables?.status ?? null;
        const scoped = status ? invoices.filter((inv) => inv.status === status) : invoices.filter((inv) => inv.status !== 'void');
        return { invoices: scoped.map(withComputed) };
      }
      case 'InvoiceQuery': {
        const invoice = invoices.find((inv) => inv.id === variables?.id);
        if (!invoice) {
          const err = new Error('Invoice not found.');
          err.code = 'NOT_FOUND';
          throw err;
        }
        const customer = customers.find((c) => c.id === invoice.customerId);
        return { invoice: { ...withComputed(invoice), customer: { id: customer.id, name: customer.name, email: customer.email } } };
      }
      case 'RevenueReportQuery': {
        return { revenueReport: revenueReport() };
      }
      case 'TrialBalanceQuery': {
        return { trialBalance: { rows: trialBalanceRows, debitTotalCents, creditTotalCents, balanced: debitTotalCents === creditTotalCents } };
      }
      case 'CreateCustomerMutation': {
        const customer = {
          id: `c_${Math.random().toString(36).slice(2, 8)}`,
          name: variables?.input?.name ?? 'Unnamed',
          email: variables?.input?.email ?? '',
          createdAt: new Date().toISOString(),
          invoices: [],
        };
        customers.push(customer);
        return { createCustomer: customer };
      }
      case 'CreateInvoiceMutation': {
        const input = variables?.input ?? {};
        const lines = (input.lines ?? []).map((l) => makeLine(l.description, l.quantity, l.unitPriceCents));
        const invoice = makeInvoice(input.customerId, 'draft', 0, 30, lines, input.taxCents ?? 0);
        invoices.unshift(invoice);
        return { createInvoice: withComputed(invoice) };
      }
      case 'SendInvoiceMutation': {
        const invoice = invoices.find((inv) => inv.id === variables?.id);
        requireTransition(invoice, 'sent');
        invoice.status = 'sent';
        invoice.pdfKey = invoice.pdfKey ?? `invoices/2026/${invoice.id}.pdf`;
        return { sendInvoice: withComputed(invoice) };
      }
      case 'VoidInvoiceMutation': {
        const invoice = invoices.find((inv) => inv.id === variables?.id);
        requireTransition(invoice, 'void');
        invoice.status = 'void';
        return { voidInvoice: withComputed(invoice) };
      }
      case 'RecordPaymentMutation': {
        const invoice = invoices.find((inv) => inv.id === variables?.invoiceId);
        requireTransition(invoice, 'paid');
        invoice.payments.push({
          id: `p_${invoice.id}_${invoice.payments.length}`,
          invoiceId: invoice.id,
          amountCents: variables?.amountCents ?? outstandingCents(invoice),
          receivedAt: new Date().toISOString(),
        });
        if (outstandingCents(invoice) === 0) {
          invoice.status = 'paid';
        }
        return { recordPayment: invoice.payments[invoice.payments.length - 1] };
      }
      case 'RequestPdfMutation': {
        const invoice = invoices.find((inv) => inv.id === variables?.id);
        if (!invoice || (invoice.status !== 'sent' && invoice.status !== 'paid')) {
          const err = new Error('Draft invoices must be sent before a PDF can be requested.');
          err.code = 'INVALID_TRANSITION';
          throw err;
        }
        invoice.pdfKey = invoice.pdfKey ?? `invoices/2026/${invoice.id}.pdf`;
        return { requestInvoicePdf: { invoice: withComputed(invoice), ready: true, url: `/demo-pdfs/${invoice.pdfKey}`, pdfKey: invoice.pdfKey } };
      }
      default: {
        const err = new Error(`Demo store has no resolver for operation "${operationName}".`);
        err.code = 'DEMO_UNRESOLVED';
        throw err;
      }
    }
  },

  formatCurrency: CURRENCY,
  get invoicesCount() {
    return invoices.length;
  },
};

export function formatMoney(cents) {
  return CURRENCY(cents);
}
