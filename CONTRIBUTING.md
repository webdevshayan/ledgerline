# Contributing to Ledgerline

Thanks for looking at this repo. It is a portfolio project built for the
**Staff/Senior Software Engineer (Elixir + Frontend)** role at 10Pearls, so it is
written to be *reviewed like a team codebase*, not just run. That shapes how
contributions are handled here too.

## Development setup

```bash
npm install          # installs api + trinity-ds workspaces
npm run test         # api + design-system unit tests
```

The Ember app (`apps/web`) manages its own dependencies:

```bash
cd apps/web && npm install && npx ember build --environment=production
```

For a full running stack (Postgres, LocalStack S3/SQS, API, web):

```bash
docker compose up
```

## Review checklist

Every PR here should be reviewable in about five minutes. Reviewers check:

- **Pure core stays pure.** `apps/api/src/ledger/engine.ts` and
  `apps/api/src/invoices/state-machine.ts` must not import Prisma, Fastify,
  or the database. They are typed functions on plain structs so they can be
  property-tested and reasoned about in isolation.
- **Ledger invariants.** Every journal entry posted anywhere in the codebase
  goes through `assertBalanced` / `postEntry`. A new feature that touches
  money must show how debits equal credits in its tests.
- **Typed GraphQL errors.** Resolvers throw domain errors that map to
  stable error codes in `extensions.code` (e.g. `LEDGER_UNBALANCED`,
  `INVALID_TRANSITION`). Client-facing errors never leak stack traces.
- **Design system discipline.** UI code consumes tokens from
  `packages/trinity-ds/src/tokens.ts` (or the generated CSS custom
  properties). Hard-coded hex values or pixel values in app components are
  review-blocking.
- **No fabricated data.** Docs and load-test targets state expectations as
  labeled targets; results sections stay empty until measurements exist.
- **Tests.** Bug fixes add a regression test first. New pure functions land
  with edge-case coverage (zero, negative, empty, boundary).

## Mentoring & onboarding

This repo doubles as a demonstration of the mentoring culture the role calls
for, so onboarding is treated as part of the product:

- `docs/interview-walkthrough.md` is a 30-minute guided tour a new engineer
  (or interviewer) can follow without any prior context.
- `docs/jd-traceability.md` maps every job-description requirement to the
  exact files that prove it, the same way a staff engineer maps requirements
  to evidence in a design review.
- Good first tasks are kept small and self-contained: adding a design-system
  component variant with tests, adding a GraphQL field with a typed error
  path, or extending the ledger engine's unit tests with a tricky case.
- PRs are expected to explain *why* in the description, not just *what*, so
  reviewers can teach through the review rather than only gate it.

## Ground rules

- All code and docs in English.
- Conventional, boring patterns: Fastify + Apollo Server 4, Prisma, Ember
  Octane, no exotic addons or build tricks.
- Never commit `.env`, tokens, or real AWS credentials; `.env.example` is the
  documented surface.
- `docs/adr/*` records architectural decisions. If a PR changes an
  architecture-level choice, it references or adds an ADR.

## License

By contributing you agree that contributions are licensed under the MIT
license that already covers the repository.
