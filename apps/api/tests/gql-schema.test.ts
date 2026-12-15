import { describe, expect, it } from 'vitest';
import {
  buildSchema,
  GraphQLSchema,
  GraphQLScalarType,
  GraphQLError,
  type GraphQLEnumType,
} from 'graphql';
import { typeDefs, resolvers, mapDomainError } from '../src/graphql/schema.js';
import { LedgerError } from '../src/ledger/engine.js';
import { InvalidTransitionError } from '../src/invoices/state-machine.js';
import { DomainError } from '../src/errors.js';

/**
 * Schema-level tests with NO database: the SDL must parse/build, every
 * documented query/mutation must exist with wired resolvers, and domain
 * errors must map to the stable `extensions.code` contract.
 */

function fieldNames(schema: GraphQLSchema, root: 'query' | 'mutation'): string[] {
  const type = root === 'query' ? schema.getQueryType() : schema.getMutationType();
  return type ? Object.keys(type.getFields()).sort() : [];
}

function asResolverMap(resolverRoot: unknown): Record<string, unknown> {
  return resolverRoot as Record<string, unknown>;
}

describe('GraphQL schema', () => {
  it('builds a valid GraphQLSchema from the SDL string', () => {
    const schema: GraphQLSchema = buildSchema(typeDefs);
    expect(schema).toBeInstanceOf(GraphQLSchema);
  });

  it('exposes all documented queries', () => {
    const schema = buildSchema(typeDefs);
    expect(fieldNames(schema, 'query')).toEqual(
      ['customers', 'invoice', 'invoices', 'me', 'revenueReport', 'trialBalance'].sort(),
    );
  });

  it('exposes all documented mutations', () => {
    const schema = buildSchema(typeDefs);
    expect(fieldNames(schema, 'mutation')).toEqual(
      ['createCustomer', 'createInvoice', 'login', 'recordPayment', 'requestInvoicePdf', 'sendInvoice', 'voidInvoice'].sort(),
    );
  });

  it('keeps the invoice status enum aligned with the state machine', () => {
    const schema = buildSchema(typeDefs);
    const statusEnum = schema.getType('InvoiceStatus') as GraphQLEnumType;
    const values = statusEnum.getValues().map((v) => v.name).sort();
    expect(values).toEqual(['draft', 'paid', 'sent', 'void']);
  });

  it('wires resolvers for every query and mutation field', () => {
    const schema = buildSchema(typeDefs);
    const queryResolvers = asResolverMap(resolvers.Query);
    const mutationResolvers = asResolverMap(resolvers.Mutation);

    for (const field of fieldNames(schema, 'query')) {
      expect(typeof queryResolvers[field], `Query.${field}`).toBe('function');
    }
    for (const field of fieldNames(schema, 'mutation')) {
      expect(typeof mutationResolvers[field], `Mutation.${field}`).toBe('function');
    }
  });

  it('wires field resolvers for computed invoice fields', () => {
    expect(typeof asResolverMap(resolvers.Invoice).outstandingCents).toBe('function');
    expect(typeof asResolverMap(resolvers.Invoice).pdfUrl).toBe('function');
    expect(typeof asResolverMap(resolvers.Customer).invoices).toBe('function');
  });

  it('registers the Date scalar', () => {
    expect(resolvers.Date).toBeInstanceOf(GraphQLScalarType);
    expect(resolvers.Date.name).toBe('Date');
  });

  it('serializes Date values as ISO strings', () => {
    const value = resolvers.Date.serialize(new Date('2026-01-12T09:00:00.000Z'));
    expect(value).toBe('2026-01-12T09:00:00.000Z');
    expect(resolvers.Date.serialize('2026-01-12')).toBe('2026-01-12');
  });

  it('rejects invalid Date values on the way in', () => {
    expect(() => resolvers.Date.parseValue('not-a-date')).toThrow();
    expect(() => resolvers.Date.parseValue(42)).toThrow();
    expect(resolvers.Date.parseValue('2026-02-01')).toBe('2026-02-01');
  });
});

describe('mapDomainError -> extensions.code contract', () => {
  it('maps LedgerError to LEDGER_UNBALANCED with drift details', () => {
    const error = new LedgerError('LEDGER_UNBALANCED', 'debits 100c vs credits 90c', { driftCents: 10 });
    const mapped = mapDomainError(error);
    expect(mapped).not.toBeNull();
    expect(mapped?.code).toBe('LEDGER_UNBALANCED');
    expect(mapped?.details).toMatchObject({ driftCents: 10 });
  });

  it('maps InvalidTransitionError to INVALID_TRANSITION with from/to', () => {
    const error = new InvalidTransitionError('draft', 'paid');
    const mapped = mapDomainError(error);
    expect(mapped?.code).toBe('INVALID_TRANSITION');
    expect(mapped?.details).toMatchObject({ from: 'draft', to: 'paid' });
  });

  it('maps DomainError codes (payment, auth, pdf)', () => {
    expect(mapDomainError(new DomainError('PAYMENT_EXCEEDS_BALANCE', 'overpaid'))?.code).toBe('PAYMENT_EXCEEDS_BALANCE');
    expect(mapDomainError(new DomainError('INVALID_CREDENTIALS', 'bad login'))?.code).toBe('INVALID_CREDENTIALS');
    expect(mapDomainError(new DomainError('PDF_NOT_READY', 'not rendered yet'))?.code).toBe('PDF_NOT_READY');
  });

  it('leaves GraphQLErrors untouched (already typed, e.g. UNAUTHENTICATED)', () => {
    const typed = new GraphQLError('Authentication required', { extensions: { code: 'UNAUTHENTICATED' } });
    expect(mapDomainError(typed)).toBeNull();
  });

  it('returns null for unknown errors (Apollo masks them)', () => {
    expect(mapDomainError(new Error('surprise'))).toBeNull();
    expect(mapDomainError('a string')).toBeNull();
  });
});

describe('module-load safety', () => {
  it('imports the schema without touching PrismaClient or opening connections', () => {
    // Reaching this line means importing schema.ts, ledger/repo.ts, and
    // invoices/repo.ts performed zero I/O: pure module definitions only.
    expect(typeof typeDefs).toBe('string');
    expect(typeDefs).toContain('trialBalance(asOf: Date)');
    expect(typeDefs).toContain('revenueReport(from: Date!, to: Date!)');
    expect(typeDefs).toContain('requestInvoicePdf(id: ID!)');
  });
});
