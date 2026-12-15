# Security Policy

## Scope

Ledgerline is a portfolio project. It runs locally and in CI with demo data
only. There is no production deployment, no real customer data, and no real
payment processing. That said, the repo is written to production hygiene
standards because it is presented as an engineering sample.

## Reporting a vulnerability

Open a GitHub issue describing the problem, or use the contact link on
[github.com/webdevshayan](https://github.com/webdevshayan). Please do not
include credentials, customer-identifying data, or working exploits in the
issue text; describe reproduction steps and impact instead. A response is
targeted within five business days.

## Known boundaries (read before auditing)

- **Demo authentication.** The `login` mutation checks demo users seeded in
  the database with bcrypt-hashed passwords, and issues JWTs signed with
  `JWT_SECRET`. Secret rotation and refresh tokens are out of scope for this
  project; `docs/HLD.md` treats them as an explicit non-goal.
- **Money integrity is the priority.** The double-entry engine enforces
  debit/credit balance at write time, and the state machine rejects illegal
  invoice transitions (e.g. `draft -> paid`). These are treated as integrity
  controls, not convenience features, and both have dedicated test suites.
- **AWS access is least-privilege by design.** The API needs only `s3:PutObject`
  / `s3:GetObject` on its bucket prefix and `sqs:ReceiveMessage`,
  `sqs:DeleteMessage`, `sqs:ChangeMessageVisibility` on one queue. The
  LocalStack setup in `docker-compose.yml` mirrors that shape locally. Never
  point the API at a bucket you do not own.
- **Presigned URLs.** Invoice PDFs are served via short-lived S3 presigned GET
  URLs (`@aws-sdk/s3-request-presigner`) so object bytes never proxy through
  the API process.
- **No secrets in the repo.** `.env.example` documents every variable with
  development defaults; real values live outside the repo. CI never needs
  cloud credentials: LocalStack stands in for S3/SQS and Postgres is a service
  container.

## Supported versions

Only the latest `main` branch is supported. There are no release branches.
