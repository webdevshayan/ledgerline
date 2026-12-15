import Controller from '@ember/controller';
import { service } from '@ember/service';
import { action } from '@ember/object';
import { tracked } from '@glimmer/tracking';
import { SEND_INVOICE_MUTATION, VOID_INVOICE_MUTATION, RECORD_PAYMENT_MUTATION, REQUEST_PDF_MUTATION } from 'ledgerline-web/utils/operations';

export default class InvoicesShowController extends Controller {
  @service gql;
  @service router;

  @tracked error = null;
  @tracked notice = null;
  @tracked paymentDollars = '';
  @tracked busy = false;

  get canSend() {
    return this.model.invoice?.status === 'draft';
  }

  get canVoid() {
    return this.model.invoice?.status === 'sent';
  }

  get canPay() {
    return this.model.invoice?.status === 'sent' && (this.model.invoice?.outstandingCents ?? 0) > 0;
  }

  get pdfUrl() {
    return this.model.invoice?.pdfUrl ?? null;
  }

  @action
  async run(mutation, variables, notice) {
    this.busy = true;
    this.error = null;
    this.notice = null;
    try {
      await this.gql.request(mutation, variables);
      this.notice = notice;
      this.refreshModel();
    } catch (e) {
      this.error = e.message;
    } finally {
      this.busy = false;
    }
  }

  @action
  send() {
    void this.run(SEND_INVOICE_MUTATION, { id: this.model.invoice.id }, 'Invoice sent.');
  }

  @action
  void() {
    void this.run(VOID_INVOICE_MUTATION, { id: this.model.invoice.id }, 'Invoice voided — reversal posted to the ledger.');
  }

  @action
  async recordPayment() {
    const cents = Math.round((parseFloat(this.paymentDollars) || 0) * 100);
    const amount = cents > 0 ? cents : (this.model.invoice.outstandingCents ?? 0);
    if (amount <= 0) {
      this.error = 'Enter an amount greater than zero.';
      return;
    }
    await this.run(RECORD_PAYMENT_MUTATION, { invoiceId: this.model.invoice.id, amountCents: amount }, 'Payment recorded — cash and AR postings created.');
    this.paymentDollars = '';
  }

  @action
  requestPdf() {
    void this.run(REQUEST_PDF_MUTATION, { id: this.model.invoice.id }, 'PDF render queued via SQS.');
  }

  @action
  updatePayment(event) {
    this.paymentDollars = event.target.value;
  }

  refreshModel() {
    this.router.refresh('invoices.show');
  }
}
