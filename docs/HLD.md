# High-Level Design — Ledgerline

Status: Living document · Author: Shayan · Scope: v1.0 invoicing & accounting SaaS

## 1. Purpose

Ledgerline is a small-business invoicing and accounting service (ZipBooks-inspired, not affiliated): customers receive invoices, payments settle them, every money movement lands in a **double-entry ledger**, and invoice PDFs render asynchronously. It exists as a portfolio demonstration of the practices the 10Pearls Staff/Senior (Elixir + Frontend) role demands — architecture ownership, HLD discipline, event-driven pipelines, design-system engineering, and honest measurement.

### Goals

- Money integrity: the ledger **cannot** hold unbalanced entries; trial balance is a hard invariant.
- Invoice lifecycle as an explicit state machine (`draft → sent → paid`, `sent → void`) enforced server-side with stable error codes.
- Async PDF rendering: never block the request path on document generation.
- Design-system-first frontend: one token source, two consumption styles (React/Emotion components and framework-agnostic vanilla web components for Ember).
- Full local reproducibility: `docker compose up` including S3/SQS stand-ins (LocalStack).

### Non-goals (v1)

- Multi-tenant billing or permissions beyond a two-role demo (owner/clerk).
- Bank feeds, payroll, or tax filing integrations.
- Localization/currency handling beyond integer cents + single currency.

## 2. Context (C4 level 1)

```mermaid
flowchart LR
  OPS[Operations staff<br/>owner / clerk] --> UI[Ember dashboard]
  UI --> API[Ledgerline GraphQL API]
  API --> LED[(Postgres 16<br/>ledger + invoices)]
  API --> SQS[(AWS SQS<br/>invoice-pdf queue)]
  WORKER[PDF worker<br/>same API process] --> SQS
  WORKER --> S3[(AWS S3<br/>PDF objects)]
  OPS -->|presigned GET| S3
```

## 3. Containers (C4 level 2)

```mermaid
flowchart TB
  subgraph apps/web [Ember Octane dashboard]
    R[Routes + templates]
    S[services: session, gql]
    WC[Trinity-style vanilla web components]
  end

  subgraph apps/api [Node 20 · Fastify · Apollo Server 4]
    GQL[GraphQL schema + resolvers]
    SM[invoice state machine]
    LE[pure ledger engine]
    REPO[Prisma repositories]
    QP[queue producer]
    QC[queue consumer]
    PDF[PDFKit renderer]
    ST[storage adapter]
  end

  R --> S -->|fetch POST /graphql| GQL
  WC -. imported bundle .-> R
  GQL --> SM --> REPO
  GQL --> LE --> REPO
  REPO --> PG[(Postgres)]
  GQL --> QP
  QP --> SQS[(SQS)]
  SQS --> QC --> PDF --> ST --> S3[(S3)]
  QC --> REPO
```

Key rule: **pure domain logic never imports the database.** `engine.ts` and `state-machine.ts` are plain functions over typed structures — the repository layer composes them with Prisma. This is what makes the 58-test suite run in milliseconds and the logic verifiable without infrastructure.

## 4. Data model

```mermaid
erDiagram
  CUSTOMER ||--o{ INVOICE : places
  INVOICE ||--|{ INVOICE_LINE : contains
  INVOICE ||--o{ PAYMENT : receives
  PAYMENT }o--|| JOURNAL_ENTRY : posts
  INVOICE }o--|| JOURNAL_ENTRY : "sent posting"
  JOURNAL_ENTRY ||--|{ JOURNAL_LINE : balanced-by
  JOURNAL_LINE }o--|| ACCOUNT : against
```

- `Account` — chart of accounts (`1000 Cash`, `1100 Accounts Receivable`, `2000 Sales Tax Payable`, `4000 Product Revenue`).
- `JournalEntry` / `JournalLine` — every line is debit-or-credit with integer cents; the engine asserts `Σdebit == Σcredit > 0` before any insert.
- Postings: **sending** an invoice credits Revenue + Tax Payable and debits AR; **recording a payment** debits Cash and credits AR. Voiding reverses with a counter-entry.

## 5. Key sequences

### Send an invoice → journal posting

```mermaid
sequenceDiagram
  participant UI as Ember dashboard
  participant API as GraphQL API
  participant SM as state machine
  participant DB as Postgres (Prisma)
  UI->>API: mutation sendInvoice(id)
  API->>SM: assert allowed transition draft→sent
  SM-->>API: ok (or INVALID_TRANSITION)
  API->>DB: invoice.update(status: sent)
  API->>DB: engine.postEntry(debit AR, credit Revenue, credit Tax)
  API-->>UI: Invoice(status: sent)
```

### Async PDF pipeline

```mermaid
sequenceDiagram
  participant UI as Ember dashboard
  participant API as GraphQL API
  participant SQS as SQS queue
  participant W as consumer (in-process)
  participant S3 as S3 bucket
  UI->>API: mutation requestInvoicePdf(id)
  API->>SQS: send {invoiceId}
  API-->>UI: {ready: false, url: null}
  SQS->>W: poll → message
  W->>W: PDFKit render invoice
  W->>S3: putObject(invoices/.../pdf)
  W->>DB: invoice.pdfKey set
  UI->>API: re-query invoice → pdfUrl (presigned GET)
```

## 6. API surface

GraphQL at `/graphql` (schema: `apps/api/src/graphql/schema.ts`). Queries: `me`, `customers`, `invoices(status)`, `invoice(id)`, `trialBalance(asOf)`, `revenueReport(from,to)`. Mutations: `login`, `createCustomer`, `createInvoice`, `sendInvoice`, `voidInvoice`, `recordPayment`, `requestInvoicePdf`. Errors carry stable `extensions.code`: `UNAUTHENTICATED`, `INVALID_CREDENTIALS`, `INVALID_TRANSITION`, `LEDGER_UNBALANCED`, `INVALID_INVOICE_LINES`, `EMAIL_TAKEN`, `INVALID_DATE`.

## 7. Security

- **AuthN**: JWT bearer tokens (`jsonwebtoken`), login mutation issues tokens; bcrypt-hashed seed users; Fastify preHandler guards GraphQL.
- **AuthZ**: two demo roles (`owner`, `clerk`) enforced in resolvers; the HLD roadmap item is row-level tenancy.
- **Integrity**: the ledger engine is the tamper boundary — resolvers cannot create money rows without passing through balance assertions.
- **Secrets**: everything from environment (`src/config.ts`); `.env.example` documents required keys; nothing hard-coded (CI fails the build if `.env` is committed — gitignored).
- **AWS**: least-privilege IAM roles per task (documented in `deploy/README.md`); presigned GET URLs expire in minutes.

## 8. Observability

- Fastify request logging (pino) with request ids.
- `/healthz` liveness endpoint for k8s probes.
- Structured error logs from the queue consumer (poison messages logged + discarded, never crash the worker).
- Roadmap: OpenTelemetry traces over the SQS round-trip; Prometheus metrics for queue depth.

## 9. Capacity & scaling

| Dimension | Assumption | Plan |
| --- | --- | --- |
| Invoices | ~10k/month per tenant | Postgres handles far beyond; add read replicas for reports |
| PDF renders | bursty, seconds-long | scale `QUEUE_CONCURRENCY`; SQS is the buffer; HPA on API pods |
| GraphQL reads | dashboard bursts | p95 target **< 300 ms** at 50 VUs (see `load/README.md` — target, to be measured per environment) |
| Data growth | journal lines dominate | partition `journal_lines` by year when > 100M rows |

## 10. Failure modes

| Failure | Detection | Response |
| --- | --- | --- |
| SQS unavailable | producer error log | mutation returns typed error; invoice still sent (posting is sync, PDF async) |
| S3 upload fails | consumer error | invoice marked `pdfReady: false`; `requestInvoicePdf` re-queues; poison messages discarded after log |
| Unbalanced posting attempt | engine assertion | rejected before DB write (`LEDGER_UNBALANCED`) — impossible state |
| Invalid transition | state machine | typed `INVALID_TRANSITION`, UI surfaces it on the invoice page |
| Postgres down | probe fails | k8s restarts pod; compose healthcheck gates API boot |

## 11. Cost notes (AWS, rough)

- SQS + S3 for ~10k invoices/month: single-digit dollars (standard tiers).
- The dominant cost is the API compute: 2× small tasks behind an ALB; HPA keeps it proportional.
- LocalStack in dev keeps AWS spend at zero while the code path stays identical.

## 12. ADRs

- [0001 — Node + Fastify + Apollo Server](adr/0001-node-fastify-apollo.md)
- [0002 — Prisma + Postgres](adr/0002-prisma-postgres.md)
- [0003 — SQS PDF pipeline](adr/0003-sqs-pdf-pipeline.md)
- [0004 — Ember Octane (ZipBooks alignment)](adr/0004-ember-octane-zipbooks-alignment.md)
- [0005 — Trinity-style design system: React + Emotion + vanilla](adr/0005-trinity-style-ds-react-emotion-vanilla.md)
