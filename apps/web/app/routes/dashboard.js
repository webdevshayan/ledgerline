import Route from '@ember/routing/route';
import { service } from '@ember/service';
import { REVENUE_REPORT_QUERY, INVOICES_QUERY, TRIAL_BALANCE_QUERY } from 'ledgerline-web/utils/operations';

function monthStartISO() {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  return start.toISOString().slice(0, 10);
}

function monthEndISO() {
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));
  return end.toISOString().slice(0, 10);
}

export default class DashboardRoute extends Route {
  @service gql;

  async model() {
    try {
      const [revenue, invoices, trialBalance] = await Promise.all([
        this.gql.request(REVENUE_REPORT_QUERY, { from: monthStartISO(), to: monthEndISO() }),
        this.gql.request(INVOICES_QUERY, { status: null }),
        this.gql.request(TRIAL_BALANCE_QUERY, {}),
      ]);
      return { error: null, revenue: revenue.revenueReport, invoices: invoices.invoices, trialBalance: trialBalance.trialBalance };
    } catch (error) {
      return { error: error.message, revenue: null, invoices: [], trialBalance: null };
    }
  }
}
