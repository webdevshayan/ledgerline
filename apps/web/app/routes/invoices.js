import Route from '@ember/routing/route';
import { service } from '@ember/service';
import { INVOICES_QUERY } from 'ledgerline-web/utils/operations';

export default class InvoicesRoute extends Route {
  @service gql;

  async model() {
    try {
      const data = await this.gql.request(INVOICES_QUERY, { status: null });
      return { error: null, invoices: data.invoices };
    } catch (error) {
      return { error: error.message, invoices: [] };
    }
  }
}
