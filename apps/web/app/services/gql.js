import Service, { inject as service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import config from 'ledgerline-web/config/environment';
import { demoStore } from './demo-data';

function operationName(document) {
  const match = /\b(?:query|mutation)\s+([A-Za-z0-9_]+)/.exec(document);
  return match ? match[1] : 'AnonymousOperation';
}

/**
 * Minimal GraphQL-over-fetch client (vanilla JS, no ember-data, no addon).
 *
 * - POSTs {query, variables} to the API at config.APP.apiBase.
 * - Attaches the session bearer token when present.
 * - Surfaces server errors as JS errors carrying `code` (the API's stable
 *   `extensions.code` values, e.g. INVALID_TRANSITION, LEDGER_UNBALANCED) so
 *   UI code branches on codes, never on message text.
 * - In demo mode (no token + static deployment) requests are resolved by the
 *   in-repo demo store instead of the network.
 */
export default class GqlService extends Service {
  @service session;

  @tracked lastCode = null;

  get endpoint() {
    return config.APP?.apiBase ?? '/api/graphql';
  }

  get demoMode() {
    return this.session.demoMode;
  }

  async request(document, variables = {}) {
    if (this.demoMode) {
      return this.resolveDemo(document, variables);
    }

    const headers = { 'content-type': 'application/json' };
    if (this.session.token) {
      headers.authorization = `Bearer ${this.session.token}`;
    }

    let response;
    try {
      response = await fetch(this.endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ query: document, variables }),
      });
    } catch {
      const err = new Error(`Network error contacting the Ledgerline API at ${this.endpoint}.`);
      err.code = 'NETWORK_ERROR';
      throw err;
    }

    if (!response.ok) {
      const err = new Error(`Ledgerline API returned HTTP ${response.status}.`);
      err.code = 'HTTP_ERROR';
      throw err;
    }

    const payload = await response.json();
    if (payload.errors && payload.errors.length > 0) {
      const first = payload.errors[0];
      const err = new Error(first.message ?? 'GraphQL error.');
      err.code = first.extensions?.code ?? 'GRAPHQL_ERROR';
      this.lastCode = err.code;
      throw err;
    }

    return payload.data;
  }

  resolveDemo(document, variables) {
    return demoStore.resolve(operationName(document), variables);
  }
}
