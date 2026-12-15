# Interview walkthrough — Ledgerline (30 minutes)

A script for presenting this project in an interview, tuned to the 10Pearls Staff/Senior (Elixir + Frontend) role. Open the live Ember demo and the repo side by side.

## 0–3 min · Frame it

- Two companion repos: care-pulse (Elixir/Phoenix/Absinthe/Kafka/React) and this one (Ember/Node/vanilla-DS/SQS+S3). "Together they cover every line of the JD — this one covers the Ember/ZipBooks side."
- Open `docs/jd-traceability.md`: requirement → file → tests. "This is the map; everything else is evidence."

## 3–8 min · The ledger core (problem-solving)

- `apps/api/src/ledger/engine.ts`: pure functions — `assertBalanced`, `postEntry`, `computesTrialBalance` with a zero-sum check. "No DB imports: money integrity is not an ORM concern."
- Walk the posting flow: send invoice → debit AR, credit Revenue + Tax; record payment → debit Cash, credit AR. Void reverses.
- Show `tests/ledger-engine.test.ts` (21 tests, all pure). "This is why the suite runs in milliseconds — the core never touches infrastructure."

## 8–13 min · State machine + GraphQL (API craft)

- `invoices/state-machine.ts`: draft→sent→paid, sent→void; everything else rejected. Demo in the live API: try `recordPayment` on a draft → `INVALID_TRANSITION`.
- `graphql/schema.ts`: stable `extensions.code` values via `mapDomainError`. "Clients branch on codes, not message text — that's a maintainability decision, not a style one."

## 13–18 min · Async pipeline (AWS)

- `requestInvoicePdf` → SQS → PDFKit render → S3 → presigned GET. ADR 0003 for the why (never block the request path; bursty work absorbs into the queue).
- Point out the adapter split: SQS/S3 in prod, in-memory in tests, LocalStack in compose — "same code path at zero AWS spend."

## 18–25 min · Ember + design system (frontend craft)

- Live demo: dashboard `<tl-stat-card>`s, invoice list filters, create-invoice form, send → record payment flow (demo store mirrors the real state machine).
- `packages/trinity-ds`: one token source → React+Emotion components AND vanilla web components; the Ember app consumes the vanilla bundle with zero framework coupling. "Trinity-style conventions, not the trademarked system — the practice is what transfers."
- ADR 0004: why no ember-data (GraphQL API + 40-line fetch service instead).

## 25–30 min · Engineering culture

- CI: three jobs (api, trinity-ds, ember) + Pages deploy. "Build what the team reviews, not what impresses alone."
- HLD: failure modes table, capacity plan, security section. Load methodology with labeled SLO targets.
- Close with: "What I'd build next with the team: row-level tenancy, OpenTelemetry over the SQS round-trip, and porting the ledger invariants into DB-level constraints for defense in depth."

## Hard questions I expect (and honest answers)

- "Have you used ZipBooks' actual codebase?" — No; inspired-by problem class, clean-room implementation, stated everywhere.
- "Why no ember-data?" — GraphQL API; the fetch service is smaller, typed enough, and the state lives server-side.
- "Are those load numbers real?" — No, they're labeled targets; methodology in `load/README.md`, measured per environment only.
- "Elixir depth?" — that's care-pulse: Phoenix + Absinthe subscriptions + Kafka consumer with the same pure-core discipline.
