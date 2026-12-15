import { describe, expect, it } from 'vitest';
import { MemoryQueue } from '../src/queue/memory.js';
import { MemoryObjectStore } from '../src/storage/memory.js';
import { invoicePdfKey, processInvoicePdfJob } from '../src/queue/consumer.js';
import type { InvoicePdfJob } from '../src/queue/types.js';

describe('MemoryQueue (dev/test transport for the PDF pipeline)', () => {
  it('delivers jobs to a started consumer and drains to idle', async () => {
    const queue = new MemoryQueue();
    const received: InvoicePdfJob[] = [];
    queue.start(async (job) => {
      received.push(job);
    });
    await queue.send({ invoiceId: 'inv-1', requestedAt: '2026-01-12T09:00:00.000Z' });
    await queue.send({ invoiceId: 'inv-2', requestedAt: '2026-01-12T09:05:00.000Z' });
    await queue.waitForIdle();

    expect(received.map((job) => job.invoiceId)).toEqual(['inv-1', 'inv-2']);
    expect(queue.depth).toBe(0);
  });

  it('buffers jobs sent before the consumer starts', async () => {
    const queue = new MemoryQueue();
    await queue.send({ invoiceId: 'early', requestedAt: '2026-01-12T09:00:00.000Z' });
    expect(queue.depth).toBe(1);

    const received: InvoicePdfJob[] = [];
    queue.start(async (job) => {
      received.push(job);
    });
    await queue.waitForIdle();
    expect(received).toHaveLength(1);
  });

  it('keeps draining when a handler fails (no poison-pill starvation)', async () => {
    const queue = new MemoryQueue();
    const processed: string[] = [];
    queue.start(async (job) => {
      if (job.invoiceId === 'bad') throw new Error('render exploded');
      processed.push(job.invoiceId);
    });

    await queue.send({ invoiceId: 'bad', requestedAt: '2026-01-12T09:00:00.000Z' });
    await queue.send({ invoiceId: 'good', requestedAt: '2026-01-12T09:01:00.000Z' });
    await queue.waitForIdle();

    expect(processed).toEqual(['good']);
    await queue.stop();
  });

  it('stop() waits for in-flight work', async () => {
    const queue = new MemoryQueue();
    let finished = false;
    queue.start(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      finished = true;
    });
    await queue.send({ invoiceId: 'slow', requestedAt: '2026-01-12T09:00:00.000Z' });
    await queue.stop();
    expect(finished).toBe(true);
  });
});

describe('MemoryObjectStore (dev/test storage adapter)', () => {
  it('stores and presigns objects with the memory:// scheme', async () => {
    const store = new MemoryObjectStore('bucket-demo');
    await store.put({ key: 'invoices/INV-2026-0002.pdf', body: Buffer.from('%PDF-test'), contentType: 'application/pdf' });
    const url = await store.presignGet('invoices/INV-2026-0002.pdf');
    expect(url).toBe('memory://bucket-demo/invoices/INV-2026-0002.pdf');
    expect(store.get('invoices/INV-2026-0002.pdf')?.toString('utf8')).toBe('%PDF-test');
    expect(store.size).toBe(1);
  });

  it('refuses to presign unknown keys', async () => {
    const store = new MemoryObjectStore();
    await expect(store.presignGet('missing.pdf')).rejects.toThrowError(/no object/);
  });
});

describe('invoicePdfKey + processInvoicePdfJob contract', () => {
  it('builds deterministic keys', () => {
    expect(invoicePdfKey('invoices', 'INV-2026-0002')).toBe('invoices/INV-2026-0002.pdf');
    expect(invoicePdfKey('preview', 'INV-2026-0100')).toBe('preview/INV-2026-0100.pdf');
  });

  it('rejects jobs for missing invoices with a stable code', async () => {
    // A prisma-shaped stub is enough: the "not found" path never queries.
    const fakeDb = {
      invoice: {
        findUnique: async () => null,
        update: async () => {
          throw new Error('should not be called');
        },
      },
    } as unknown as Parameters<typeof processInvoicePdfJob>[0]['db'];
    const store = new MemoryObjectStore();
    await expect(
      processInvoicePdfJob({ db: fakeDb, storage: store }, { invoiceId: 'ghost', requestedAt: '2026-01-12T09:00:00.000Z' }),
    ).rejects.toMatchObject({ code: 'INVOICE_NOT_FOUND' });
  });
});
