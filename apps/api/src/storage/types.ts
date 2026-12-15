/**
 * Storage adapter contract for rendered invoice PDFs.
 *
 * Two implementations exist and are interchangeable at the call site:
 * - `S3ObjectStore` (src/storage/s3.ts) — real S3 via the AWS SDK v3.
 * - `MemoryObjectStore` (src/storage/memory.ts) — in-process map used in
 *   dev (no AWS account needed) and unit tests.
 */

export interface PutObjectInput {
  key: string;
  body: Buffer | Uint8Array;
  contentType: string;
}

export interface ObjectStore {
  /** Store an object. Idempotent per key (last write wins). */
  put(input: PutObjectInput): Promise<void>;
  /** Short-lived presigned download URL; bytes never proxy through the API. */
  presignGet(key: string): Promise<string>;
}
