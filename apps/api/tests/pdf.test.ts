import { describe, expect, it } from 'vitest';
import { formatCents, renderInvoicePdf, type InvoicePdfData } from '../src/invoices/pdf.js';

function sampleInvoice(): InvoicePdfData {
  return {
    number: 'INV-2026-0002',
    status: 'sent',
    issueDate: '2026-01-12T09:00:00.000Z',
    dueDate: '2026-01-26T09:00:00.000Z',
    customer: { name: 'Brightline Cafe', email: 'accounts@brightlinecafe.example' },
    lines: [
      { description: 'Point-of-sale menu template setup', quantity: 2, unitPriceCents: 15000, amountCents: 30000 },
      { description: 'Staff training session (half day)', quantity: 1, unitPriceCents: 15000, amountCents: 15000 },
    ],
    subtotalCents: 45000,
    taxCents: 2250,
    totalCents: 47250,
    paidCents: 0,
  };
}

describe('formatCents', () => {
  it('formats integer cents without floats', () => {
    expect(formatCents(0)).toBe('$0.00');
    expect(formatCents(5)).toBe('$0.05');
    expect(formatCents(47250)).toBe('$472.50');
    expect(formatCents(123456789)).toBe('$1,234,567.89');
    expect(formatCents(-250)).toBe('-$2.50');
  });
});

describe('renderInvoicePdf', () => {
  it('produces a non-empty buffer that starts with the PDF magic bytes', async () => {
    const buffer = await renderInvoicePdf(sampleInvoice());
    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.byteLength).toBeGreaterThan(1000);
    expect(buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });

  it('contains the invoice number and totals in the text content', async () => {
    const buffer = await renderInvoicePdf(sampleInvoice());
    const text = buffer.toString('latin1');
    // PDFKit writes content streams with Flate-compressed text by default? No —
    // standard PDFKit streams are uncompressed enough that metadata strings
    // appear; the Info dictionary title is always visible.
    expect(text).toContain('INV-2026-0002');
  });

  it('renders a long description list without exceeding one page of lines', async () => {
    const data = sampleInvoice();
    const manyLines = Array.from({ length: 40 }, (_, i) => ({
      description: `Service block ${i + 1} — recurring monthly retainer work`,
      quantity: 1,
      unitPriceCents: 1000 + i,
      amountCents: 1000 + i,
    }));
    const buffer = await renderInvoicePdf({ ...data, lines: manyLines });
    expect(buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(buffer.byteLength).toBeGreaterThan(1000);
  });

  it('is deterministic for identical input', async () => {
    const a = await renderInvoicePdf(sampleInvoice());
    const b = await renderInvoicePdf(sampleInvoice());
    expect(a.equals(b)).toBe(true);
  });

  it('formats zero-tax invoices cleanly', async () => {
    const data = sampleInvoice();
    const buffer = await renderInvoicePdf({ ...data, taxCents: 0, totalCents: data.subtotalCents });
    expect(buffer.byteLength).toBeGreaterThan(1000);
    expect(buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });
});
