# Ledgerline

> Double-entry invoicing & accounting SaaS with an async PDF pipeline and a Trinity-style design system — a ZipBooks-inspired portfolio project.

[![CI](https://github.com/webdevshayan/ledgerline/actions/workflows/ci.yml/badge.svg)](https://github.com/webdevshayan/ledgerline/actions/workflows/ci.yml)
[![Pages](https://github.com/webdevshayan/ledgerline/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/webdevshayan/ledgerline/actions/workflows/deploy-pages.yml)

**Live demo (Ember dashboard, static):** https://webdevshayan.github.io/ledgerline/

Built for the **10Pearls Staff/Senior Software Engineer (Elixir + Frontend)** role (Karachi) by **Shayan — [github.com/webdevshayan](https://github.com/webdevshayan)**.

Ledgerline is the second of two companion portfolio repos. The first, **[care-pulse](https://github.com/webdevshayan/care-pulse)**, proves the Elixir half of the role: Phoenix, Absinthe GraphQL, Kafka, and React. **Ledgerline deliberately covers what care-pulse does not**: Ember.js (the ZipBooks signal — ZipBooks is 10Pearls' SMB accounting product), Node.js/Fastify, vanilla JavaScript design-system engineering, Emotion, S3/SQS async processing, and a real double-entry ledger. Ledgerline is *inspired by* ZipBooks and is **not affiliated** with 10Pearls or ZipBooks; see [docs/why-this-project.md](docs/why-this-project.md) for the honest framing.

## Quickstart (one command)

```bash
docker compose up
```

That brings up the full stack:

| Service | URL | Notes |
| --- | --- | --- |
| Web (Ember, nginx) | http://localhost:4200/ledgerline/ | Static Ember production build |
| API (Fastify + Apollo) | http://localhost:4000/graphql | GraphQL playground at `/graphql` |
| API health | http://localhost:4000/healthz | Liveness/readiness probe target |
| Postgres 16 | localhost:5432 | Migrated + seeded on API boot |
| LocalStack | localhost:4566 | Stands in for S3 + SQS |

The API container runs `prisma migrate deploy` + seed on boot, so the demo data
(chart of accounts, customers, invoices, payments) exists immediately.

## What it proves

- **Double-entry ledger engine** (`apps/api/src/ledger/engine.ts`): pure, airtight
  TypeScript — balance assertions, posting, trial balance with a zero-sum check.
  Zero database imports; the Prisma-backed repository layer calls into it.
- **Invoice state machine** (`apps/api/src/invoices/state-machine.ts`): `draft → sent
  → paid`, `sent → void`, everything else rejected with a typed GraphQL error code.
- **Async invoice PDF pipeline**: `requestInvoicePdf` mutation → SQS → consumer →
  PDFKit render → S3 upload → presigned download URL. Swappable queue/storage
  adapters (SQS+S3 in prod, in-memory in dev/tests).
- **Trinity-style design system** (`packages/trinity-ds`): React + Emotion
  components and dependency-free vanilla web components (`<tl-button>`,
  `<tl-badge>`, `<tl-stat-card>`) sharing one token source. This follows
  Trinity-style conventions (token-first, consistent UI primitives) — it is not
  the trademarked 10Pearls Trinity system.
- **Ember Octane dashboard** (`apps/web`): the ZipBooks signal. Boring, standard
  Octane patterns, no ember-data, a tiny fetch-based GraphQL client service.
- **Ops maturity**: Dockerfiles, docker-compose with LocalStack, Rancher/K8s
  manifests with probes and resource limits, k6 load scripts with *labeled*
  SLO targets, HLD with C4 diagrams and failure modes.

## Architecture

```mermaid
flowchart LR
  subgraph client
    E[Ember Octane dashboard]
    D[Trinity-style DS<br/>React + Emotion + vanilla WC]
  end
  subgraph api[apps/api - Node 20 / Fastify]
    G[GraphQL - Apollo Server 4]
    L[Workflow resolvers<br/>invoices, payments, auth]
    LE[Pure ledger engine]
    SM[Invoice state machine]
    Q[Queue producer]
    C[Queue consumer]
    P[PDFKit renderer]
    S3[Storage adapter]
  end
  subgraph infra
    PG[(Postgres 16<br/>Prisma)]
    SQS[[SQS - invoice-pdf]]
    B[(S3 - invoice PDFs)]
  end

  E -->|GraphQL over HTTPS| G
  D -. tokens .-> E
  G --> L --> LE
  L --> SM
  L --> PG
  LE --> PG
  L -->|requestInvoicePdf| Q -->|enqueue invoiceId| SQS
  SQS --> C --> P --> S3 --> B
  C --> PG
  E -->|presigned GET| B
```

## Repository map

```
ledgerline/
├── apps/
│   ├── api/            # Fastify + Apollo Server 4 + Prisma (Node 20, TypeScript strict)
│   │   ├── prisma/     # schema + deterministic seed
│   │   └── src/        # ledger/, invoices/, queue/, storage/, graphql/
│   └── web/            # Ember Octane dashboard (own install; no ember-data)
├── packages/
│   └── trinity-ds/     # @ledgerline/trinity-ds: tokens, React+Emotion, vanilla WC
├── docker/             # Dockerfile.api (multi-stage), Dockerfile.web (nginx)
├── deploy/             # ECR push script, K8s/Rancher manifests, flow README
├── load/               # k6 GraphQL flow script + methodology (targets, not results)
├── docs/               # HLD, ADRs 0001–0005, JD traceability, interview walkthrough
├── scripts/            # sync-ds.sh — build vanilla bundle into apps/web/public
└── .github/workflows/  # ci.yml (api + trinity-ds + ember), deploy-pages.yml
```

**Every job-description requirement maps to evidence:** see
[docs/jd-traceability.md](docs/jd-traceability.md).

## Test commands

| Scope | Command | What it covers |
| --- | --- | --- |
| API unit | `cd apps/api && npx vitest run` | Ledger engine, state machine, PDF bytes, GraphQL schema wiring |
| API integration | same command with `DATABASE_URL` set | Real Postgres: invoice → payment → balanced journal entries (CI has a Postgres service; skips locally without the env var) |
| Design system | `cd packages/trinity-ds && npx vitest run` | React components render variants; vanilla custom elements register + reflect attributes |
| Typecheck | `npx tsc --noEmit` in `apps/api` / `packages/trinity-ds` | Strict TypeScript, no emit |
| Ember build | `cd apps/web && npx ember build --environment=production` | Ember production build under `/ledgerline/` root URL |
| Ember tests | `cd apps/web && npx ember test` | QUnit unit tests (needs Chrome locally / in CI) |
| Full stack | `docker compose up` | Postgres + LocalStack + API + web |

## Demo login

The seed creates two demo users (see `apps/api/prisma/seed.ts`):

| Email | Password | Role |
| --- | --- | --- |
| `owner@ledgerline.dev` | `demo-password-1` | owner |
| `clerk@ledgerline.dev` | `demo-password-2` | clerk |

Log in via the `login` GraphQL mutation; the Ember session service stores the
token and attaches it to every request.

## Try the ledger in 60 seconds

```graphql
mutation { login(email: "owner@ledgerline.dev", password: "demo-password-1") { token } }
```

```graphql
query { trialBalance { rows { accountCode accountName debitCents creditCents } balanced } }
```

`revenueReport(from: "2026-01-01", to: "2026-12-31")` and the invoice workflow
mutations (`createInvoice`, `sendInvoice`, `recordPayment`, `requestInvoicePdf`)
are documented in the schema at `apps/api/src/graphql/schema.ts`.

## License

MIT — see [LICENSE](LICENSE).
