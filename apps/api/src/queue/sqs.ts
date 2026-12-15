/**
 * SQS queue adapter (AWS SDK v3). Production transport for the PDF pipeline.
 *
 * - Producer: SendMessage with a JSON `{ invoiceId, requestedAt }` body.
 * - Consumer: long-poll ReceiveMessage loop; the handler is awaited before
 *   DeleteMessage so a crashed worker leaves the message for redelivery
 *   (visibility timeout) — at-least-once semantics, handled downstream by the
 *   idempotent consumer (`processInvoicePdfJob` re-renders deterministically).
 *
 * Least-privilege IAM: sqs:ReceiveMessage, sqs:DeleteMessage,
 * sqs:ChangeMessageVisibility, sqs:GetQueueAttributes on one queue
 * (see docs/HLD.md, "Security").
 */

import {
  DeleteMessageCommand,
  ReceiveMessageCommand,
  SQSClient,
  SendMessageCommand,
} from '@aws-sdk/client-sqs';
import type { AppConfig } from '../config.js';
import type { InvoicePdfJob, JobHandler, QueueConsumer, QueueProducer } from './types.js';

export class SqsQueue implements QueueProducer, QueueConsumer {
  private readonly client: SQSClient;
  private readonly queueUrl: string;
  private polling = false;

  constructor(config: AppConfig) {
    this.client = new SQSClient({
      region: config.awsRegion,
      endpoint: config.awsEndpointUrl,
      credentials: {
        accessKeyId: config.awsAccessKeyId,
        secretAccessKey: config.awsSecretAccessKey,
      },
    });
    this.queueUrl = config.queueUrl;
  }

  async send(job: InvoicePdfJob): Promise<void> {
    await this.client.send(
      new SendMessageCommand({
        QueueUrl: this.queueUrl,
        MessageBody: JSON.stringify(job),
      }),
    );
  }

  start(handler: JobHandler): void {
    if (this.polling) return;
    this.polling = true;
    void this.poll(handler);
  }

  async stop(): Promise<void> {
    this.polling = false;
  }

  private async poll(handler: JobHandler): Promise<void> {
    while (this.polling) {
      try {
        const result = await this.client.send(
          new ReceiveMessageCommand({
            QueueUrl: this.queueUrl,
            MaxNumberOfMessages: 5,
            WaitTimeSeconds: 10, // long poll
            AttributeNames: ['All'],
          }),
        );

        for (const message of result.Messages ?? []) {
          try {
            const job = parseJob(message.Body);
            await handler(job);
            await this.client.send(
              new DeleteMessageCommand({
                QueueUrl: this.queueUrl,
                ReceiptHandle: message.ReceiptHandle,
              }),
            );
          } catch {
            // Malformed body or handler failure: do NOT delete. The message
            // returns after the visibility timeout and is retried; the DLQ
            // policy configured in infra handles poison messages.
          }
        }
      } catch {
        // Transport-level failure (network, LocalStack cold start): back off
        // briefly and keep polling instead of crashing the process.
        await sleep(1000);
      }
    }
  }
}

function parseJob(body: string | undefined): InvoicePdfJob {
  if (!body) throw new Error('SQS message has no body');
  const parsed = JSON.parse(body) as { invoiceId?: unknown; requestedAt?: unknown };
  if (typeof parsed.invoiceId !== 'string' || parsed.invoiceId === '') {
    throw new Error(`SQS message body is not a valid InvoicePdfJob: ${body.slice(0, 200)}`);
  }
  return {
    invoiceId: parsed.invoiceId,
    requestedAt: typeof parsed.requestedAt === 'string' ? parsed.requestedAt : new Date().toISOString(),
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
