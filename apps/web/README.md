# Ledgerline web — Ember Octane dashboard

The Ember frontend for [Ledgerline](../../README.md): dashboard metrics, invoice list + filters, invoice detail with the full send → pay → PDF flow, customers, and login.

## Stack notes

- Ember ~5.12, Octane edition, Glimmer components + tracked state.
- **No ember-data** — a tiny fetch-based GraphQL client service (`app/services/gql.js`) with error-code extraction; session/token state lives in `app/services/session.js`.
- UI primitives are the **Trinity-style vanilla web components** from `packages/trinity-ds` (`<tl-stat-card>`, `<tl-badge>`, …), loaded as a plain script (`public/trinity-vanilla.js`, refreshed by `bash scripts/sync-ds.sh` at the repo root).
- **Demo mode**: the static GitHub Pages deployment has no API behind it, so with no token the `gql` service resolves operations against `app/services/demo-data.js` — an in-memory store mirroring the real API's state machine (`draft → sent → paid`, `sent → void`, balanced trial balance). Logging in with a real user switches the app to the live API.

## Commands

```bash
npm install
npx ember serve                    # dev server (proxies nothing; API base is config.APP.apiBase)
npx ember build --environment=production   # outputs dist/ with rootURL /ledgerline/
npx ember test                     # QUnit suite (needs Chrome)
```

## Tests

`tests/unit/services/gql-test.js` + `tests/unit/services/demo-data-test.js` cover the operation-name extraction, the demo state machine (including the `INVALID_TRANSITION` rejection path) and the balanced trial balance. Run in CI via `ember test`.
