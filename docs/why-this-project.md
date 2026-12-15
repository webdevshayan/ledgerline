# Why this project — and why it targets 10Pearls

## The honest framing

**Ledgerline is inspired by ZipBooks and is not affiliated with 10Pearls or ZipBooks.** ZipBooks is 10Pearls' SMB accounting product (zipbooks.com) — simple, beautiful accounting, invoicing and billing. This repo is a clean-room portfolio exercise that mirrors the *problem class* (invoicing, payments, double-entry integrity, PDF delivery) and the *stack signals* the 10Pearls Staff/Senior (Elixir + Frontend) role asks for: Ember JS "specifically for Zipbooks", Node.js, vanilla JavaScript, Skylab/Trinity-style design-system work with Emotion.

Nothing here claims access to ZipBooks' codebase, designs, or data.

## Why fintech

10Pearls serves healthcare, fintech, energy, education, real estate, retail and hi-tech clients. Accounting software is the domain where engineering discipline is most visible in the product: money arithmetic cannot float, postings cannot be unbalanced, state transitions cannot be skipped. A double-entry ledger with pure, exhaustively tested invariants demonstrates the "deliver efficient, scalable solutions for complex problems" line of the JD with proof, not adjectives.

## What this repo says about how I work

1. **Pure core, thin edges.** The ledger engine and invoice state machine are plain functions; Prisma, Fastify and PDFKit are replaceable edges. Tests run in milliseconds because the core never touches infrastructure.
2. **Honest demos.** The GitHub Pages Ember demo runs on an in-repo demo store that mirrors the API's state machine — the README says exactly that, instead of faking a backend.
3. **Design systems as products.** One token source, two consumption surfaces (React/Emotion and vanilla web components), a regression test to keep them from drifting.
4. **Measured, not invented.** `load/README.md` defines SLO *targets* and how to measure them; no fabricated benchmark numbers anywhere.

## Companion

[care-pulse](https://github.com/webdevshayan/care-pulse) proves the other half of the role: Elixir/Phoenix, Absinthe GraphQL subscriptions, Kafka, AWS SQS/S3, React 18 + Apollo. Together the two repos cover every line of the JD with runnable evidence.
