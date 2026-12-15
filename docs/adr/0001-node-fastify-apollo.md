# ADR 0001 — Node.js + Fastify + Apollo Server for the API

Status: Accepted · Date: 2026-12

## Context

Ledgerline needs a typed GraphQL API with file-safe async processing. The role it targets works daily with Node.js alongside Elixir services, and the JD lists "solid Node.js experience". The companion repo (care-pulse) already demonstrates Phoenix/Absinthe; this repo deliberately exercises the Node stack.

## Decision

- **Fastify 4** as the HTTP layer: fast, schema-light, mature plugin ecosystem (`@as-integrations/fastify`).
- **Apollo Server 4** for GraphQL: canonical federation-free server, stable `formatError` hook for mapping domain errors to `extensions.code`.
- **TypeScript strict** end to end; ESM modules.

## Consequences

- Domain errors are plain JS classes (`LedgerError`, `InvalidTransitionError`, `DomainError`) translated once in `mapDomainError` — clients branch on codes, never messages.
- Apollo's schema-first resolvers stay thin; business rules live in pure modules (`ledger/engine.ts`, `invoices/state-machine.ts`).
- Rejected: Express (weaker perf, older ecosystem conventions), NestJS (framework weight outruns a repo this size), tRPC (the target ecosystem is GraphQL).
