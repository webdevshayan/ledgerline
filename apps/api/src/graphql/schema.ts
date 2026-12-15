/**
 * GraphQL schema (SDL) + resolvers.
 *
 * Design rules:
 * - Resolvers are thin: validation lives in the repos/pure modules, not here.
 * - Domain errors (LedgerError, DomainError, InvalidTransitionError) are
 *   thrown raw and translated to stable `extensions.code` values by
 *   `mapDomainError`, wired into Apollo's `formatError` in server.ts. Clients
 *   branch on codes like LEDGER_UNBALANCED / INVALID_TRANSITION — never on
 *   message text.
 * - No DB calls happen at module load, so the schema can be built and
 *   inspected in unit tests without Postgres (see tests/gql-schema.test.ts).
 */

import { GraphQLScalarType, GraphQLError, Kind } from 'graphql';
import { Prisma } from '@prisma/client';
import { LedgerError } from '../ledger/engine.js';
import { InvalidTransitionError } from '../invoices/state-machine.js';
import { DomainError } from '../errors.js';
import { ACCOUNT_CODES, trialBalance } from '../ledger/repo.js';
import {
  createInvoice,
  getInvoice,
  listInvoices,
  recordPayment,
  sendInvoice,
  voidInvoice,
  outstandingCents,
  type InvoiceWithRelations,
} from '../invoices/repo.js';
import { signToken, verifyPassword, type AuthUser } from '../auth.js';
import type { LedgerContext } from './context.js';
import { loadUserRow } from './context.js';

export const typeDefs = /* GraphQL */ `
  scalar Date

  enum InvoiceStatus {
    draft
    sent
    paid
    void
  }

  type User {
    id: ID!
    email: String!
    name: String!
    role: String!
  }

  type Customer {
    id: ID!
    name: String!
    email: String!
    createdAt: Date!
    invoices: [Invoice!]!
  }

  type InvoiceLine {
    id: ID!
    description: String!
    quantity: Int!
    unitPriceCents: Int!
    amountCents: Int!
  }

  type Payment {
    id: ID!
    invoiceId: ID!
    amountCents: Int!
    receivedAt: Date!
  }

  type Invoice {
    id: ID!
    number: String!
    status: InvoiceStatus!
    issueDate: Date!
    dueDate: Date!
    subtotalCents: Int!
    taxCents: Int!
    totalCents: Int!
    outstandingCents: Int!
    pdfUrl: String
    customer: Customer!
    lines: [InvoiceLine!]!
    payments: [Payment!]!
  }

  type TrialBalanceRow {
    accountCode: String!
    accountName: String!
    debitCents: Int!
    creditCents: Int!
  }

  type TrialBalance {
    rows: [TrialBalanceRow!]!
    debitTotalCents: Int!
    creditTotalCents: Int!
    balanced: Boolean!
  }

  type RevenueReport {
    from: Date!
    to: Date!
    revenueCents: Int!
    taxPayableCents: Int!
    invoiceCount: Int!
    paidInvoiceCount: Int!
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type InvoicePdfStatus {
    invoice: Invoice!
    ready: Boolean!
    url: String
    pdfKey: String
  }

  input CustomerInput {
    name: String!
    email: String!
  }

  input InvoiceLineInput {
    description: String!
    quantity: Int!
    unitPriceCents: Int!
  }

  input InvoiceInput {
    customerId: ID!
    lines: [InvoiceLineInput!]!
    taxCents: Int
    issueDate: Date!
    dueDate: Date!
  }

  type Query {
    me: User
    customers: [Customer!]!
    invoices(status: InvoiceStatus): [Invoice!]!
    invoice(id: ID!): Invoice!
    trialBalance(asOf: Date): TrialBalance!
    revenueReport(from: Date!, to: Date!): RevenueReport!
  }

  type Mutation {
    login(email: String!, password: String!): AuthPayload!
    createCustomer(input: CustomerInput!): Customer!
    createInvoice(input: InvoiceInput!): Invoice!
    sendInvoice(id: ID!): Invoice!
    voidInvoice(id: ID!): Invoice!
    recordPayment(invoiceId: ID!, amountCents: Int!): Payment!
    requestInvoicePdf(id: ID!): InvoicePdfStatus!
  }
`;

/**
 * Translate thrown domain errors into Apollo-formatted extensions. Returns
 * null for errors it does not own (Apollo then applies default masking).
 */
export function mapDomainError(error: unknown): { code: string; message: string; details?: Record<string, unknown> } | null {
  if (error instanceof GraphQLError) return null; // already typed (e.g. UNAUTHENTICATED)
  if (error instanceof LedgerError) {
    return { code: error.code, message: error.message, details: error.details };
  }
  if (error instanceof InvalidTransitionError) {
    return { code: error.code, message: error.message, details: { from: error.from, to: error.to } };
  }
  if (error instanceof DomainError) {
    return { code: error.code, message: error.message, details: error.details };
  }
  return null;
}

function requireUser(ctx: LedgerContext): AuthUser {
  if (!ctx.user) {
    throw new GraphQLError('Authentication required: attach a bearer token from the login mutation.', {
      extensions: { code: 'UNAUTHENTICATED' },
    });
  }
  return ctx.user;
}

function parseDateArg(value: string, name: string): Date {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new DomainError('INVALID_DATE', `Argument "${name}" is not a parseable date.`, { value });
  }
  return parsed;
}

const DateScalar = new GraphQLScalarType({
  name: 'Date',
  description: 'ISO-8601 date or datetime string (UTC).',
  serialize(value: unknown): string {
    if (value instanceof Date) return value.toISOString();
    return String(value);
  },
  parseValue(value: unknown): string {
    if (typeof value !== 'string' || Number.isNaN(new Date(value).getTime())) {
      throw new GraphQLError('Date must be an ISO-8601 string.', { extensions: { code: 'INVALID_DATE' } });
    }
    return value;
  },
  parseLiteral(ast): string {
    if (ast.kind !== Kind.STRING) {
      throw new GraphQLError('Date must be provided as a string literal.', { extensions: { code: 'INVALID_DATE' } });
    }
    if (Number.isNaN(new Date(ast.value).getTime())) {
      throw new GraphQLError(`"${ast.value}" is not a parseable date.`, { extensions: { code: 'INVALID_DATE' } });
    }
    return ast.value;
  },
});

function mapPrismaUniqueViolation(error: unknown, message: string): unknown {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return new DomainError('EMAIL_TAKEN', message);
  }
  return error;
}

export const resolvers = {
  Date: DateScalar,

  Query: {
    me: async (_parent: unknown, _args: Record<string, never>, ctx: LedgerContext) => loadUserRow(ctx),

    customers: async (_parent: unknown, _args: Record<string, never>, ctx: LedgerContext) => {
      requireUser(ctx);
      return ctx.db.customer.findMany({
        include: { invoices: true },
        orderBy: { name: 'asc' },
      });
    },

    invoices: async (
      _parent: unknown,
      args: { status?: 'draft' | 'sent' | 'paid' | 'void' },
      ctx: LedgerContext,
    ) => {
      requireUser(ctx);
      return listInvoices(ctx.db, args.status);
    },

    invoice: async (_parent: unknown, args: { id: string }, ctx: LedgerContext) => {
      requireUser(ctx);
      return getInvoice(ctx.db, args.id);
    },

    trialBalance: async (_parent: unknown, args: { asOf?: string }, ctx: LedgerContext) => {
      requireUser(ctx);
      return trialBalance(ctx.db, args.asOf ? parseDateArg(args.asOf, 'asOf') : undefined);
    },

    revenueReport: async (
      _parent: unknown,
      args: { from: string; to: string },
      ctx: LedgerContext,
    ) => {
      requireUser(ctx);
      const from = parseDateArg(args.from, 'from');
      const to = parseDateArg(args.to, 'to');
      if (to.getTime() < from.getTime()) {
        throw new DomainError('INVALID_DATE', '"to" must not precede "from".', { from: args.from, to: args.to });
      }

      const revenueLines = await ctx.db.journalLine.findMany({
        where: { entry: { date: { gte: from, lte: to } }, account: { code: ACCOUNT_CODES.productRevenue } },
      });
      const taxLines = await ctx.db.journalLine.findMany({
        where: { entry: { date: { gte: from, lte: to } }, account: { code: ACCOUNT_CODES.salesTaxPayable } },
      });

      // Revenue and tax are credit-normal; void reversals naturally net out.
      const revenueCents = revenueLines.reduce(
        (sum, line) => sum + (line.direction === 'credit' ? line.amountCents : -line.amountCents),
        0,
      );
      const taxPayableCents = taxLines.reduce(
        (sum, line) => sum + (line.direction === 'credit' ? line.amountCents : -line.amountCents),
        0,
      );

      const [invoiceCount, paidInvoiceCount] = await Promise.all([
        ctx.db.invoice.count({ where: { issueDate: { gte: from, lte: to } } }),
        ctx.db.invoice.count({ where: { issueDate: { gte: from, lte: to }, status: 'paid' } }),
      ]);

      return {
        from: from.toISOString(),
        to: to.toISOString(),
        revenueCents,
        taxPayableCents,
        invoiceCount,
        paidInvoiceCount,
      };
    },
  },

  Mutation: {
    login: async (
      _parent: unknown,
      args: { email: string; password: string },
      ctx: LedgerContext,
    ) => {
      const user = await ctx.db.user.findUnique({ where: { email: args.email.trim().toLowerCase() } });
      if (!user || !(await verifyPassword(args.password, user.passwordHash))) {
        throw new DomainError('INVALID_CREDENTIALS', 'Email or password is incorrect.');
      }
      const token = signToken({ id: user.id, email: user.email, role: user.role }, ctx.config.jwtSecret);
      return { token, user };
    },

    createCustomer: async (
      _parent: unknown,
      args: { input: { name: string; email: string } },
      ctx: LedgerContext,
    ) => {
      requireUser(ctx);
      const name = args.input.name.trim();
      const email = args.input.email.trim().toLowerCase();
      if (name === '' || email === '') {
        throw new DomainError('INVALID_INVOICE_LINES', 'Customer name and email are required.');
      }
      try {
        return await ctx.db.customer.create({ data: { name, email }, include: { invoices: true } });
      } catch (error) {
        throw mapPrismaUniqueViolation(error, `A customer with email ${email} already exists.`);
      }
    },

    createInvoice: async (
      _parent: unknown,
      args: { input: Parameters<typeof createInvoice>[1] },
      ctx: LedgerContext,
    ) => {
      requireUser(ctx);
      return createInvoice(ctx.db, args.input);
    },

    sendInvoice: async (_parent: unknown, args: { id: string }, ctx: LedgerContext) => {
      requireUser(ctx);
      return sendInvoice(ctx.db, args.id);
    },

    voidInvoice: async (_parent: unknown, args: { id: string }, ctx: LedgerContext) => {
      requireUser(ctx);
      return voidInvoice(ctx.db, args.id);
    },

    recordPayment: async (
      _parent: unknown,
      args: { invoiceId: string; amountCents: number },
      ctx: LedgerContext,
    ) => {
      requireUser(ctx);
      return recordPayment(ctx.db, args.invoiceId, args.amountCents);
    },

    requestInvoicePdf: async (_parent: unknown, args: { id: string }, ctx: LedgerContext) => {
      requireUser(ctx);
      const invoice = await getInvoice(ctx.db, args.id);
      if (invoice.status === 'draft') {
        throw new InvalidTransitionError('draft', 'sent', 'Draft invoices must be sent before a PDF can be requested.');
      }
      await ctx.queue.send({ invoiceId: invoice.id, requestedAt: new Date().toISOString() });
      const url = invoice.pdfKey ? await ctx.storage.presignGet(invoice.pdfKey) : null;
      return { invoice, ready: Boolean(invoice.pdfKey), url, pdfKey: invoice.pdfKey ?? null };
    },
  },

  Invoice: {
    outstandingCents: (parent: InvoiceWithRelations) => outstandingCents(parent),
    pdfUrl: async (parent: InvoiceWithRelations, _args: Record<string, never>, ctx: LedgerContext) => {
      if (!parent.pdfKey) return null;
      try {
        return await ctx.storage.presignGet(parent.pdfKey);
      } catch {
        return null;
      }
    },
  },

  Customer: {
    // Eager-loaded when the parent query included invoices; otherwise a
    // targeted per-customer lookup keeps deep selection sets correct.
    invoices: (parent: { id: string; invoices?: unknown[] }, _args: Record<string, never>, ctx: LedgerContext) =>
      parent.invoices ??
      ctx.db.invoice.findMany({
        where: { customerId: parent.id },
        include: { lines: true, payments: true, customer: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: 'desc' },
      }),
  },
};
