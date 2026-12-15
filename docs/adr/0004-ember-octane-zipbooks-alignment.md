# ADR 0004 — Ember Octane for the dashboard (ZipBooks alignment)

Status: Accepted · Date: 2026-12

## Context

ZipBooks is 10Pearls' SMB accounting product and the job description calls out Ember JS ("a plus — specifically for Zipbooks"). The React+TypeScript+Apollo stack is proven in the companion repo (care-pulse); this repo exists partly to prove the *other* half of the frontend requirement.

## Decision

- **Ember Octane** (`ember-source ~5.12`) with the standard ember-cli blueprint: Glimmer components, tracked state, typed-ish plain JS services.
- **No ember-data.** The API surface is GraphQL; a ~40-line fetch-based `gql` service (POST + error-code extraction) covers every call. Pulling in an ORM for a GraphQL API adds ceremony without value.
- **Vanilla web components for UI primitives** (`<tl-button>`, `<tl-badge>`, `<tl-stat-card>` from `packages/trinity-ds`): Ember templates consume them directly — framework-agnostic design system proven in practice.
- A **demo store** (`app/services/demo-data.js`) mirrors the API's shapes and state-machine rules so the GitHub Pages static build is genuinely interactive without a backend; the same code path switches to the live API the moment a login token exists.

## Consequences

- Honest scope: the Ember app proves routing, services, actions, template idioms and tests (`ember test` in CI) — not Ember's deepest addon ecosystem.
- Static hosting works because the demo store lives in-repo; the README says so explicitly rather than faking a live backend.
- Rejected: React again (duplicates care-pulse, no ZipBooks signal), Glimmer SSR setup (out of scope for the portfolio target).
