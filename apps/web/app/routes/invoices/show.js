import Route from '@ember/routing/route';
import { service } from '@ember/service';
import { INVOICE_QUERY } from 'ledgerline-web/utils/operations';

export default class InvoicesShowRoute extends Route {
  @service gql;

  async model(params) {
    try {
      const data = await this.gql.request(INVOICE_QUERY, { id: params.id });
      return { error: null, invoice: data.invoice };
    } catch (error) {
      return { error: error.message, invoice: null };
    }
  }
}
