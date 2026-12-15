import Controller from '@ember/controller';
import { service } from '@ember/service';
import { action } from '@ember/object';
import { tracked } from '@glimmer/tracking';
import { CREATE_INVOICE_MUTATION } from 'ledgerline-web/utils/operations';

export default class InvoicesNewController extends Controller {
  @service gql;
  @service router;

  @tracked customerId = '';
  @tracked description = '';
  @tracked quantity = 1;
  @tracked unitPriceDollars = '';
  @tracked taxDollars = '0';
  @tracked dueDate = '';
  @tracked error = null;
  @tracked saving = false;

  get selectedCustomer() {
    return this.model.customers.find((c) => c.id === this.customerId) ?? null;
  }

  get unitPriceCents() {
    return Math.round((parseFloat(this.unitPriceDollars) || 0) * 100);
  }

  get taxCents() {
    return Math.round((parseFloat(this.taxDollars) || 0) * 100);
  }

  get lineTotal() {
    return this.quantity * this.unitPriceCents;
  }

  get total() {
    return this.lineTotal + this.taxCents;
  }

  get canSave() {
    return this.customerId !== '' && this.description.trim() !== '' && this.quantity > 0 && this.unitPriceCents > 0 && !this.saving;
  }

  @action
  updateCustomer(event) {
    this.customerId = event.target.value;
  }

  @action
  updateDescription(event) {
    this.description = event.target.value;
  }

  @action
  updateQuantity(event) {
    this.quantity = Math.max(1, parseInt(event.target.value, 10) || 1);
  }

  @action
  updateUnitPrice(event) {
    this.unitPriceDollars = event.target.value;
  }

  @action
  updateTax(event) {
    this.taxDollars = event.target.value;
  }

  @action
  updateDueDate(event) {
    this.dueDate = event.target.value;
  }

  @action
  async save(event) {
    event.preventDefault();
    if (!this.canSave) return;
    this.saving = true;
    this.error = null;
    try {
      const dueDate = this.dueDate || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
      const data = await this.gql.request(CREATE_INVOICE_MUTATION, {
        input: {
          customerId: this.customerId,
          lines: [{ description: this.description.trim(), quantity: this.quantity, unitPriceCents: this.unitPriceCents }],
          taxCents: this.taxCents,
          issueDate: new Date().toISOString().slice(0, 10),
          dueDate,
        },
      });
      this.router.transitionTo('invoices.show', data.createInvoice.id);
    } catch (e) {
      this.error = e.message;
    } finally {
      this.saving = false;
    }
  }
}
