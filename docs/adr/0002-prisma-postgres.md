# ADR 0002 — Prisma + PostgreSQL for persistence

Status: Accepted · Date: 2026-12

## Context

The core domain is relational by nature: chart of accounts, journal entries and lines with balance invariants, invoices with lines and payments. Money is stored as integer cents — floats are never acceptable for currency.

## Decision

- **PostgreSQL 16** as the single datastore.
- **Prisma 5** as the ORM: schema-as-code (`prisma/schema.prisma`), typed client, migrations committed (`prisma/migrations/`).
- Pure domain logic (ledger engine, state machine) imports **no Prisma types**; repositories translate between Prisma rows and plain structures.

## Consequences

- Integration tests run only where a database exists — they self-skip without `DATABASE_URL` (`describe.skipIf`), so unit runs stay instant locally and CI wires a Postgres service container.
- Money integrity does not rely on the ORM: the engine asserts balance before insert, and a DB-level check on the trial balance query confirms at read time.
- Rejected: Drizzle (younger ecosystem), raw `pg` (more boilerplate for exactly the modelling Prisma does well), Mongo (the domain is fundamentally relational + ACID).
