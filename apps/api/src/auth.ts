/**
 * Authentication: bcrypt password verification + JWT issuing/verification.
 *
 * The demo realm has two seeded users (owner/clerk — see prisma/seed.ts).
 * JWTs are HS256, 12-hour expiry, payload { sub, email, role }. The GraphQL
 * context verifies tokens per request (src/graphql/context.ts); the Fastify
 * preHandler here guards any non-GraphQL route added later.
 */

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { DomainError } from './errors.js';

export type UserRole = 'owner' | 'clerk';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

export interface TokenPayload extends AuthUser {
  iat?: number;
  exp?: number;
}

const TOKEN_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function signToken(user: AuthUser, secret: string): string {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, secret, {
    expiresIn: TOKEN_TTL_SECONDS,
  });
}

/** Verify a JWT; returns the typed payload or null (never throws). */
export function verifyToken(token: string, secret: string): AuthUser | null {
  try {
    const decoded = jwt.verify(token, secret);
    if (typeof decoded === 'string') return null;
    const { sub, email, role } = decoded as Record<string, unknown>;
    if (typeof sub !== 'string' || typeof email !== 'string') return null;
    if (role !== 'owner' && role !== 'clerk') return null;
    return { id: sub, email, role };
  } catch {
    return null;
  }
}

export function extractBearerToken(authorization: string | undefined): string | null {
  if (!authorization) return null;
  const [scheme, value] = authorization.split(' ');
  if (!value || scheme.toLowerCase() !== 'bearer') return null;
  return value.trim();
}

/** Fastify preHandler for non-GraphQL routes. */
export function requireAuth(secret: string) {
  return async function preHandler(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const token = extractBearerToken(request.headers.authorization);
    const user = token ? verifyToken(token, secret) : null;
    if (!user) {
      return reply.code(401).send({ error: 'UNAUTHENTICATED', message: 'A valid bearer token is required.' });
    }
  };
}
