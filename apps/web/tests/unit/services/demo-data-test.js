import { module, test } from 'qunit';
import { demoStore } from 'ledgerline-web/services/demo-data';

module('Unit | Service | demo-data', function (hooks) {
  test('lists non-void invoices by default', function (assert) {
    const data = demoStore.resolve('InvoicesQuery', {});
    assert.ok(data.invoices.every((invoice) => invoice.status !== 'void'));
    assert.ok(data.invoices.every((invoice) => typeof invoice.outstandingCents === 'number'));
  });

  test('send -> record payment -> paid flow works', function (assert) {
    const draft = demoStore.resolve('InvoicesQuery', { status: 'draft' }).invoices[0];
    const sent = demoStore.resolve('SendInvoiceMutation', { id: draft.id }).sendInvoice;
    assert.strictEqual(sent.status, 'sent');
    const owed = sent.totalCents;
    const payment = demoStore.resolve('RecordPaymentMutation', { invoiceId: draft.id, amountCents: owed }).recordPayment;
    assert.strictEqual(payment.amountCents, owed);
    const after = demoStore.resolve('InvoiceQuery', { id: draft.id }).invoice;
    assert.strictEqual(after.status, 'paid');
    assert.strictEqual(after.outstandingCents, 0);
  });

  test('revenue report returns consistent counts', function (assert) {
    const report = demoStore.resolve('RevenueReportQuery', {}).revenueReport;
    assert.ok(report.invoiceCount >= report.paidInvoiceCount);
    assert.ok(report.revenueCents >= 0);
  });
});
