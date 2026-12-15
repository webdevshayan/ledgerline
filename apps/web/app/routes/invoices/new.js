import Route from '@ember/routing/route';
import { service } from '@ember/service';
import { CUSTOMERS_QUERY } from 'ledgerline-web/utils/operations';

export default class InvoicesNewRoute extends Route {
  @service gql;

  async model() {
    try {
      const data = await this.gql.request(CUSTOMERS_QUERY, {});
      return { error: null, customers: data.customers };
    } catch (error) {
      return { error: error.message, customers: [] };
    }
  }
}
