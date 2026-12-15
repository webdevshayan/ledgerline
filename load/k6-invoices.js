// k6 GraphQL flow: login → create invoice → send → record payment.
// Run against the seeded compose stack:
//   BASE_URL=http://localhost:4000/graphql k6 run load/k6-invoices.js

import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    invoice_flow: {
      executor: 'ramping-vus',
      startVUs: 1,
      stages: [
        { duration: '30s', target: 10 },
        { duration: '1m', target: 30 },
        { duration: '30s', target: 0 },
      ],
    },
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:4000/graphql';
const EMAIL = __ENV.EMAIL || 'owner@ledgerline.dev';
const PASSWORD = __ENV.PASSWORD || 'demo-password-1';

function gql(query, variables, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const res = http.post(BASE_URL, JSON.stringify({ query, variables }), { headers });
  check(res, {
    'status is 200': (r) => r.status === 200,
    'no graphql errors': (r) => r.json('errors') === undefined,
  });
  return res.json('data');
}

export function setup() {
  const data = gql(
    `mutation Login($email: String!, $password: String!) { login(email: $email, password: $password) { token user { email } } }`,
    { email: EMAIL, password: PASSWORD },
  );
  return { token: data.login.token };
}

export default function (setupData) {
  const token = setupData.token;

  const customers = gql(`query CustomersQuery { customers { id name } }`, {}, token);
  const customer = customers.customers[0];

  const created = gql(
    `mutation CreateInvoice($input: InvoiceInput!) {
       createInvoice(input: $input) { id number status totalCents }
     }`,
    {
      input: {
        customerId: customer.id,
        lines: [{ description: 'k6 load-test line', quantity: 2, unitPriceCents: 12500 }],
        taxCents: 2500,
        issueDate: new Date().toISOString().slice(0, 10),
        dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      },
    },
    token,
  );

  const invoiceId = created.createInvoice.id;

  gql(`mutation Send($id: ID!) { sendInvoice(id: $id) { id status } }`, { id: invoiceId }, token);

  const invoice = gql(
    `query InvoiceQuery($id: ID!) { invoice(id: $id) { totalCents outstandingCents } }`,
    { id: invoiceId },
    token,
  );

  gql(
    `mutation Pay($invoiceId: ID!, $amountCents: Int!) { recordPayment(invoiceId: $invoiceId, amountCents: $amountCents) { id } }`,
    { invoiceId, amountCents: invoice.invoice.totalCents },
    token,
  );

  sleep(Math.random() * 2 + 0.5);
}
