/**
 * Queue contracts. The PDF pipeline is written against these interfaces so
 * the transport (SQS in production, in-memory locally/tests) is a swap, not
 * a rewrite — the same dependency shape the HLD proposes for the Elixir/Kafka
 * pipeline in the companion repo.
 */

export interface InvoicePdfJob {
  invoiceId: string;
  /** ISO timestamp of when the job was enqueued (dedup/observability). */
  requestedAt: string;
}

export interface QueueProducer {
  /** Enqueue a PDF render job. Must never throw for valid jobs. */
  send(job: InvoicePdfJob): Promise<void>;
}

export type JobHandler = (job: InvoicePdfJob) => Promise<void>;

export interface QueueConsumer {
  /** Begin consuming; one handler per consumer. Idempotent per instance. */
  start(handler: JobHandler): void;
  /** Stop consuming and wait for in-flight work to settle. */
  stop(): Promise<void>;
}
