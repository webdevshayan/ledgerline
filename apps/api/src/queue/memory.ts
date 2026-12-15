/**
 * In-memory queue used for local development (QUEUE_ENABLED=false) and unit
 * tests. It implements BOTH QueueProducer and QueueConsumer on one instance
 * and processes jobs sequentially with eager draining, so tests can await
 * `waitForIdle()` instead of polling.
 */

import type { InvoicePdfJob, JobHandler, QueueConsumer, QueueProducer } from './types.js';

export class MemoryQueue implements QueueProducer, QueueConsumer {
  private readonly jobs: InvoicePdfJob[] = [];
  private handler: JobHandler | null = null;
  private running = false;
  private inFlight = 0;
  private drainScheduled = false;

  async send(job: InvoicePdfJob): Promise<void> {
    this.jobs.push(job);
    if (this.handler) {
      this.scheduleDrain();
    }
  }

  start(handler: JobHandler): void {
    this.handler = handler;
    this.running = true;
    this.scheduleDrain();
  }

  async stop(): Promise<void> {
    // Graceful shutdown: finish already-queued work with the current handler,
    // then stop accepting further drains. New sends after stop() are kept
    // (not processed) so callers never lose data they explicitly enqueued.
    const handler = this.handler;
    while (handler && this.jobs.length > 0) {
      const job = this.jobs.shift();
      if (!job) break;
      this.inFlight += 1;
      try {
        await handler(job);
      } catch {
        // Handler failures are logged by the consumer; the queue keeps going.
      } finally {
        this.inFlight -= 1;
      }
    }
    this.running = false;
    this.handler = null;
    while (this.inFlight > 0) {
      await new Promise((resolve) => setImmediate(resolve));
    }
  }

  /** Test helper: process every queued job with the given handler, then clear. */
  async processAll(handler: JobHandler): Promise<number> {
    const pending = [...this.jobs];
    this.jobs.length = 0;
    for (const job of pending) {
      await handler(job);
    }
    return pending.length;
  }

  /** Test helper: resolve once nothing is queued or executing. */
  async waitForIdle(): Promise<void> {
    while (this.jobs.length > 0 || this.inFlight > 0 || this.drainScheduled) {
      await new Promise((resolve) => setImmediate(resolve));
    }
  }

  get depth(): number {
    return this.jobs.length;
  }

  private scheduleDrain(): void {
    if (this.drainScheduled) return;
    this.drainScheduled = true;
    setImmediate(() => {
      this.drainScheduled = false;
      void this.drain();
    });
  }

  private async drain(): Promise<void> {
    if (!this.running || !this.handler) return;
    while (this.running && this.jobs.length > 0) {
      const job = this.jobs.shift();
      if (!job) break;
      this.inFlight += 1;
      try {
        await this.handler(job);
      } catch {
        // Handlers are expected to log their own failures; the queue keeps
        // draining so one bad job cannot starve the dev loop.
      } finally {
        this.inFlight -= 1;
      }
    }
  }
}
