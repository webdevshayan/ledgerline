/**
 * GraphQL context construction. Every request gets the same dependency bag:
 * prisma client, verified user (or null), the queue producer and the storage
 * adapter. Resolvers stay thin because everything they need is here.
 */

import type { FastifyReply, FastifyRequest } from 'fastify';
import type { PrismaClient, User } from '@prisma/client';
import { extractBearerToken, verifyToken, type AuthUser } from '../auth.js';
import type { AppConfig } from '../config.js';
import type { QueueProducer } from '../queue/types.js';
import type { ObjectStore } from '../storage/types.js';

export interface LedgerContext {
  db: PrismaClient;
  config: AppConfig;
  /** Verified auth user; null for anonymous requests. */
  user: AuthUser | null;
  token: string | null;
  queue: QueueProducer;
  storage: ObjectStore;
}

export interface ContextDeps {
  config: AppConfig;
  db: PrismaClient;
  queue: QueueProducer;
  storage: ObjectStore;
}

export function createContext(deps: ContextDeps) {
  return async function resolveContext(req: FastifyRequest, _reply: FastifyReply): Promise<LedgerContext> {
    const token = extractBearerToken(req.headers.authorization);
    const user = token ? verifyToken(token, deps.config.jwtSecret) : null;
    return {
      db: deps.db,
      config: deps.config,
      user,
      token,
      queue: deps.queue,
      storage: deps.storage,
    };
  };
}

/** Raw DB user row (resolvers map it to the GraphQL User type). */
export async function loadUserRow(ctx: LedgerContext): Promise<User | null> {
  if (!ctx.user) return null;
  return ctx.db.user.findUnique({ where: { id: ctx.user.id } });
}
