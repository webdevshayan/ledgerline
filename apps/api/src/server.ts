/**
 * HTTP entrypoint: Fastify + Apollo Server 4 at /graphql, plus /healthz.
 *
 * Queue/storage adapter selection:
 * - QUEUE_ENABLED=true  -> SQS producer/consumer + S3 storage (prod, compose).
 * - QUEUE_ENABLED=false -> in-memory queue + in-memory storage in-process, so
 *   `requestInvoicePdf` still works end-to-end in dev and unit tests with no
 *   cloud account. Same interfaces, different transport (see src/queue/types.ts).
 */

import Fastify, { type FastifyInstance } from 'fastify';
import { pathToFileURL } from 'node:url';
import { ApolloServer } from '@apollo/server';
import fastifyApollo, { fastifyApolloDrainPlugin } from '@as-integrations/fastify';
import { PrismaClient } from '@prisma/client';
import { loadConfig, type AppConfig } from './config.js';
import { typeDefs, resolvers, mapDomainError } from './graphql/schema.js';
import { createContext, type LedgerContext } from './graphql/context.js';
import { SqsQueue } from './queue/sqs.js';
import { MemoryQueue } from './queue/memory.js';
import { startPdfConsumer } from './queue/consumer.js';
import type { QueueConsumer, QueueProducer } from './queue/types.js';
import { S3ObjectStore } from './storage/s3.js';
import { MemoryObjectStore } from './storage/memory.js';
import type { ObjectStore } from './storage/types.js';

export interface ServerDeps {
  config: AppConfig;
  db: PrismaClient;
  queue: QueueProducer & Partial<QueueConsumer>;
  storage: ObjectStore;
}

const API_VERSION = '1.0.0';

export function selectQueueAdapter(config: AppConfig): QueueProducer & Partial<QueueConsumer> {
  return config.queueEnabled ? new SqsQueue(config) : new MemoryQueue();
}

export function selectStorageAdapter(config: AppConfig): ObjectStore {
  return config.queueEnabled ? new S3ObjectStore(config) : new MemoryObjectStore();
}

export async function buildServer(deps: ServerDeps): Promise<FastifyInstance> {
  const app = Fastify({ logger: { level: deps.config.logLevel } });

  const apollo = new ApolloServer<LedgerContext>({
    typeDefs,
    resolvers,
    plugins: [fastifyApolloDrainPlugin(app)],
    formatError: (formattedError, error) => {
      const mapped = mapDomainError(error);
      if (mapped) {
        return {
          ...formattedError,
          message: mapped.message,
          extensions: {
            ...formattedError.extensions,
            code: mapped.code,
            ...(mapped.details && Object.keys(mapped.details).length > 0 ? { details: mapped.details } : {}),
          },
        };
      }
      // Unknown errors stay masked by Apollo (no stack/internal message leak).
      return formattedError;
    },
  });

  await apollo.start();

  await app.register(fastifyApollo(apollo), {
    context: createContext(deps),
  });

  app.get('/healthz', async () => ({
    status: 'ok',
    version: API_VERSION,
    queue: deps.config.queueEnabled ? 'sqs' : 'memory',
    storage: deps.config.queueEnabled ? 's3' : 'memory',
  }));

  return app;
}

export interface Runtime {
  app: FastifyInstance;
  db: PrismaClient;
  queue: QueueConsumer;
}

/** Build the full runtime (server + consumer). Used by main() and tests. */
export async function buildRuntime(config: AppConfig): Promise<Runtime> {
  const db = new PrismaClient({ datasources: { db: { url: config.databaseUrl } } });
  const queue = selectQueueAdapter(config);
  const storage = selectStorageAdapter(config);

  const app = await buildServer({ config, db, queue, storage });

  // Start the PDF consumer in-process for whichever adapter was selected.
  // (SQS consumers normally run as a separate deployment; in this demo the
  // API process runs it so `docker compose up` needs no extra service.)
  if (queue instanceof MemoryQueue) {
    startPdfConsumer({ db, storage }, queue);
  } else if ('start' in queue) {
    startPdfConsumer({ db, storage }, queue as QueueConsumer);
  }

  return { app, db, queue: queue as QueueConsumer };
}

/** true when this module is the process entrypoint (node dist/src/server.js). */
function isDirectRun(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  return import.meta.url === pathToFileURL(entry).href;
}

export async function main(): Promise<void> {
  const config = loadConfig();
  const runtime = await buildRuntime(config);

  try {
    await runtime.app.listen({ port: config.port, host: config.host });
    runtime.app.log.info(`Ledgerline API ready on http://${config.host}:${config.port}/graphql`);
  } catch (error) {
    runtime.app.log.error(error, 'Failed to start API');
    process.exitCode = 1;
    await shutdown(runtime);
  }
}

export async function shutdown(runtime: Runtime): Promise<void> {
  await runtime.queue.stop?.();
  await runtime.app.close();
  await runtime.db.$disconnect();
}

// Direct run only: `node dist/src/server.js` / `tsx src/server.ts`.
if (isDirectRun()) {
  void main();
}
