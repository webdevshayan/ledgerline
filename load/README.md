# Load testing methodology — Ledgerline

Everything in `load/` defines **targets and methodology**. Result files are committed only after being measured in a real environment — nothing here is fabricated.

## How to run

```bash
# 1. Boot the seeded stack (Postgres + LocalStack + API + web)
docker compose up -d

# 2. Full invoice flow: login → create → send → pay (ramp to 30 VUs)
BASE_URL=http://localhost:4000/graphql k6 run load/k6-invoices.js
```

## SLO targets (to be verified per environment)

| Scenario | Metric | Target |
| --- | --- | --- |
| GraphQL invoice flow (create→send→pay) | p95 latency | < 400 ms @ 30 VUs |
| GraphQL reads (dashboard mix) | p95 latency | < 300 ms @ 50 VUs |
| Ledger posting | p99 latency | < 500 ms @ 30 VUs |
| PDF pipeline (SQS → render → S3) | end-to-end latency | < 10 s p95 (async by design) |
| Error rate | HTTP + GraphQL errors | < 0.5% under target load |
| API pods | saturation | < 70% CPU at target load (HPA headroom) |

## What to watch

- `http_req_duration{expected_response:true}` percentiles in the k6 summary.
- pino request logs on the API pods (request ids correlate across the flow).
- SQS `ApproximateAgeOfOldestMessage` during PDF bursts; consumer concurrency knob (`QUEUE_CONCURRENCY`).
- The ledger invariant: after any load run, `trialBalance { balanced }` must still be `true` — that check doubles as an integrity regression test under load.
