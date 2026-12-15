/**
 * S3 storage adapter (AWS SDK v3). Least-privilege by design: the runtime
 * identity needs only s3:PutObject and s3:GetObject on the invoice bucket
 * (see docs/HLD.md, "Security"). LocalStack is supported through
 * `AWS_ENDPOINT_URL` and path-style addressing.
 */

import {
  PutObjectCommand,
  S3Client,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { AppConfig } from '../config.js';
import type { ObjectStore, PutObjectInput } from './types.js';

export class S3ObjectStore implements ObjectStore {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly ttlSeconds: number;

  constructor(config: AppConfig) {
    this.client = new S3Client({
      region: config.awsRegion,
      endpoint: config.awsEndpointUrl,
      forcePathStyle: config.s3ForcePathStyle,
      credentials: {
        accessKeyId: config.awsAccessKeyId,
        secretAccessKey: config.awsSecretAccessKey,
      },
    });
    this.bucket = config.s3Bucket;
    this.ttlSeconds = config.pdfUrlTtlSeconds;
  }

  async put(input: PutObjectInput): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: input.key,
        Body: input.body,
        ContentType: input.contentType,
        ContentLength: input.body.byteLength,
      }),
    );
  }

  async presignGet(key: string): Promise<string> {
    const command = new GetObjectCommand({ Bucket: this.bucket, Key: key });
    return getSignedUrl(this.client, command, { expiresIn: this.ttlSeconds });
  }
}
