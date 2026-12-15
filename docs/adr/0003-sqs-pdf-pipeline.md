# ADR 0003 — SQS-driven asynchronous PDF pipeline

Status: Accepted · Date: 2026-12

## Context

Invoice PDFs must exist for sent/paid invoices (the ZipBooks model: "send professional invoices in seconds"), but rendering must never sit on the request path. The JD asks for AWS SQS experience explicitly.

## Decision

- `requestInvoicePdf` mutation enqueues `{invoiceId}` on SQS and immediately returns `{ready, url, pdfKey}`.
- An in-process consumer long-polls SQS, renders the PDF with **PDFKit** (pure JS — no headless Chrome dependency), uploads to **S3**, records `pdfKey` on the invoice, and the dashboard exposes a presigned GET.
- Queue and storage are **behaviour-style adapters** (`src/queue/types.ts`, `src/storage/types.ts`): SQS+S3 in production, in-memory implementations for dev/tests. LocalStack in docker-compose exercises the real AWS clients without AWS spend.

## Consequences

- Sending an invoice never fails because document rendering is down — PDF readiness is eventual and visible (`ready: false` then a re-query).
- Poison messages are logged and discarded; the worker never crashes the process.
- Scaling = raise consumer concurrency / pod count; SQS absorbs the burst.
- Rejected: synchronous render (blocks; kills p95), Redis/BullMQ (extra moving part when the JD already assumes AWS SQS), S3 event-driven render (harder to test locally).
