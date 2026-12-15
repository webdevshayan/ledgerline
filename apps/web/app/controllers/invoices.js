import Controller from '@ember/controller';
import { action } from '@ember/object';
import { tracked } from '@glimmer/tracking';

const FILTERS = ['all', 'draft', 'sent', 'paid', 'void'];

export default class InvoicesController extends Controller {
  @tracked filter = 'all';
  @tracked error = null;

  get filters() {
    return FILTERS;
  }

  get visibleInvoices() {
    if (this.filter === 'all') {
      return this.model.invoices.filter((invoice) => invoice.status !== 'void');
    }
    return this.model.invoices.filter((invoice) => invoice.status === this.filter);
  }

  @action
  setFilter(filter) {
    this.filter = filter;
  }
}
