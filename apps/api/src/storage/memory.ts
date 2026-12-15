/**
 * In-memory object store. Used when `QUEUE_ENABLED=false` so the full
 * request-PDF flow works locally with zero cloud dependencies, and by unit
 * tests. Presigned URLs are synthesized with a `memory://` scheme; they are
 * dev/test conveniences, never real HTTP endpoints.
 */

import type { ObjectStore, PutObjectInput } from './types.js';

export class MemoryObjectStore implements ObjectStore {
  private readonly objects = new Map<string, Buffer>();

  constructor(private readonly bucket = 'ledgerline-invoices') {}

  async put(input: PutObjectInput): Promise<void> {
    this.objects.set(input.key, Buffer.from(input.body));
  }

  async presignGet(key: string): Promise<string> {
    if (!this.objects.has(key)) {
      throw new Error(`MemoryObjectStore: no object for key "${key}"`);
    }
    return `memory://${this.bucket}/${key}`;
  }

  /** Test/dev helper: fetch bytes without a presigned URL. */
  get(key: string): Buffer | undefined {
    return this.objects.get(key);
  }

  /** Test/dev helper: number of stored objects. */
  get size(): number {
    return this.objects.size;
  }
}
