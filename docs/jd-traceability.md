# JD traceability — 10Pearls Staff/Senior Software Engineer (Elixir + Frontend)

Every line of the published job description (Karachi, iwork4sindh + 10pearls.applytojob.com) is mapped below to the concrete evidence in this repository. Items covered by the companion repo [care-pulse](https://github.com/webdevshayan/care-pulse) are marked as such; this repo deliberately proves the rest.

| # | Requirement | Evidence in ledgerline | Status |
| --- | --- | --- | --- |
| 1 | 5+ years full-stack, backend + frontend | Repo structure: `apps/api` (Node/TS backend), `apps/web` (Ember frontend), `packages/trinity-ds` (shared design system) — plus the companion care-pulse repo (Elixir backend + React frontend) | Proven |
| 2 | **Ember JS** ("plus", specifically for Zipbooks) | Ember Octane app: `apps/web` — routes (`app/routes/`), Glimmer templates (`app/templates/`), services (`app/services/session.js`, `app/services/gql.js`), no ember-data, vanilla-Web-Component consumption in templates. ADR 0004 explains the ZipBooks alignment | Proven |
| 3 | **Node.js** | Whole API: Fastify server (`apps/api/src/server.ts`), Apollo Server 4 integration, Prisma/Postgres data layer, JWT auth (`src/auth.ts`) | Proven |
| 4 | **Vanilla JavaScript** | Dependency-free web components (`packages/trinity-ds/src/vanilla/` — custom elements `tl-button`, `tl-badge`, `tl-stat-card`), the fetch-based GraphQL client (`apps/web/app/services/gql.js`), plain-JS helpers (`apps/web/app/helpers/format-*.js`) | Proven |
| 5 | **Skylab Design System components / Emotion for styling / Trinity Design System consistent UI** | Emotion everywhere in `packages/trinity-ds/src/components/*` (Button, Input, Badge, Card, Table, StatCard); design tokens single source (`src/tokens.ts` + `src/tokens.css`); vanilla components resolve the same tokens at runtime (`src/vanilla/shared.ts`). Honest framing: Trinity-*style* conventions, not the trademarked system — see ADR 0005 | Proven |
| 6 | AWS (ECR, S3, SQS) | S3 upload + presigned GET (`apps/api/src/storage/s3.ts`), SQS producer/consumer (`apps/api/src/queue/sqs.ts`), LocalStack parity in `docker-compose.yml`, ECR push script (`deploy/ecr-push.sh`) | Proven |
| 7 | Docker | `docker/Dockerfile.api` (multi-stage Node build), `docker/Dockerfile.web` (Ember build → nginx), full-stack `docker-compose.yml` | Proven |
| 8 | Rancher / CI-CD | Plain-Kubernetes manifests consumed by Rancher (`deploy/k8s/`, incl. HPA + probes + resource limits), Rancher flow documented in `deploy/README.md`, GitHub Actions CI (`.github/workflows/ci.yml`: api + trinity-ds + ember jobs) | Proven |
| 9 | Feature planning: HLD, oversight through load testing | `docs/HLD.md` (goals/non-goals, C4 context + containers, ERD, sequence diagrams, failure modes, capacity, security), `load/` k6 GraphQL flow script + methodology | Proven |
| 10 | Best practices: clean code, testing, maintainability | 58 API tests (pure ledger engine + state machine + PDF bytes + schema wiring + queue) + 39 design-system tests + QUnit suite; strict TypeScript; domain errors as stable `extensions.code` values (`src/errors.ts`, `src/graphql/schema.ts` mapDomainError) | Proven |
| 11 | Mentoring / engineering culture | `CONTRIBUTING.md` review checklist + onboarding notes; ADRs as decision records; `docs/interview-walkthrough.md` for running the project walkthrough with a team | Proven |
| 12 | Problem-solving: scalable solutions | Double-entry ledger with integrity invariants as the core abstraction; async PDF rendering off the request path; pagination-ready repository patterns | Proven |
| 13 | Cross-functional collaboration / consulting mindset | `docs/why-this-project.md` maps the project to 10Pearls' fintech practice and ZipBooks; HLD includes business-context section and cost notes | Proven |

## Deliberately in the companion repo (care-pulse)

| Requirement | Where |
| --- | --- |
| **Elixir + Phoenix** (primary) | `lib/care_pulse_web` endpoint/router/schema; domain contexts in `lib/care_pulse` |
| **Absinthe GraphQL** (essential) | `lib/care_pulse_web/schema.ex` — queries, mutations, **subscriptions** |
| **Kafka + AWS SQS** async/event-driven | `lib/care_pulse/kafka/` (brod publisher + group consumer), `lib/care_pulse/reports/queue/sqs.ex` |
| React v18.3 + TypeScript + **Apollo Client** | `web/` — Apollo queries/mutations/subscriptions, mock-link demo mode |
| Node.js + vanilla JS (secondary evidence) | `web/src/lib/format.js`, `web/src/api/mockLink.ts` |

## Not claimed

- Direct production experience with the trademarked Skylab/Trinity systems or ZipBooks' codebase — instead: the same *practices* (token-driven design system, Emotion styling, Ember Octane patterns) demonstrated end to end here.
- Fabricated performance numbers: `load/README.md` documents SLO **targets** and how to measure; committed result files only exist once actually measured per environment.
