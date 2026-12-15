import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Central environment parsing with safe development defaults.
 *
 * Rules:
 * - Everything has a documented default so `docker compose up` and local dev
 *   work with zero configuration (see .env.example).
 * - Only JWT_SECRET falls back to an obviously-non-secret dev value; a real
 *   deployment must set it (the Dockerfiles/compose file set their own).
 */

export interface AppConfig {
  port: number;
  host: string;
  databaseUrl: string;
  jwtSecret: string;
  logLevel: string;
  queueEnabled: boolean;
  queueUrl: string;
  awsRegion: string;
  awsAccessKeyId: string;
  awsSecretAccessKey: string;
  awsEndpointUrl?: string;
  s3Bucket: string;
  s3ForcePathStyle: boolean;
  pdfUrlTtlSeconds: number;
}

function intFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) {
    throw new Error(`Invalid integer for ${name}: "${raw}"`);
  }
  return parsed;
}

function boolFromEnv(name: string, fallback: boolean): boolean {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(raw.trim().toLowerCase());
}

function strFromEnv(name: string, fallback: string): string {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  return raw.trim();
}

function optionalStrFromEnv(name: string): string | undefined {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return undefined;
  return raw.trim();
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: intFromEnv('PORT', 4000),
    host: strFromEnv('HOST', '0.0.0.0'),
    databaseUrl: strFromEnv(
      'DATABASE_URL',
      'postgresql://ledgerline:ledgerline@localhost:5432/ledgerline?schema=public',
    ),
    jwtSecret: strFromEnv('JWT_SECRET', 'dev-only-secret-change-me'),
    logLevel: strFromEnv('LOG_LEVEL', 'info'),
    queueEnabled: boolFromEnv('QUEUE_ENABLED', false),
    queueUrl: strFromEnv(
      'QUEUE_URL',
      'http://localhost:4566/000000000000/ledgerline-invoice-pdf',
    ),
    awsRegion: strFromEnv('AWS_REGION', 'us-east-1'),
    awsAccessKeyId: strFromEnv('AWS_ACCESS_KEY_ID', 'test'),
    awsSecretAccessKey: strFromEnv('AWS_SECRET_ACCESS_KEY', 'test'),
    awsEndpointUrl: optionalStrFromEnv('AWS_ENDPOINT_URL'),
    s3Bucket: strFromEnv('S3_BUCKET', 'ledgerline-invoices'),
    s3ForcePathStyle: boolFromEnv('S3_FORCE_PATH_STYLE', true),
    pdfUrlTtlSeconds: intFromEnv('PDF_URL_TTL_SECONDS', 300),
  };
}

/** Directory containing the compiled or running source file. */
export function moduleDir(importMetaUrl: string): string {
  return path.dirname(fileURLToPath(importMetaUrl));
}
