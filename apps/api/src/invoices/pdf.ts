/**
 * Invoice PDF renderer (PDFKit). Pure function: invoice data in, PDF buffer
 * out. No DB, no clock, no randomness — the same invoice always renders the
 * same bytes, which makes the SQS consumer safe under at-least-once delivery.
 */

import PDFDocument from 'pdfkit';

export interface InvoicePdfLine {
  description: string;
  quantity: number;
  unitPriceCents: number;
  amountCents: number;
}

export interface InvoicePdfData {
  number: string;
  status: string;
  issueDate: string;
  dueDate: string;
  customer: { name: string; email: string };
  lines: readonly InvoicePdfLine[];
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  paidCents: number;
}

const PAGE_WIDTH = 595; // A4 portrait points
const MARGIN = 54;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const INK = '#1f2937';
const MUTED = '#6b7280';
const ACCENT = '#1d4ed8';

/** Integer-cents to a "$1,234.56" string. No floats in the money path. */
export function formatCents(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${sign}$${dollars.toLocaleString('en-US')}.${String(rem).padStart(2, '0')}`;
}

function formatDate(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10);
}

/**
 * Render an invoice to a PDF buffer.
 * Resolves only after the document stream finishes; rejects on stream error.
 */
export function renderInvoicePdf(data: InvoicePdfData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // Fixed CreationDate: renders are byte-deterministic, which makes the SQS
    // consumer idempotent under at-least-once redelivery and lets tests
    // compare buffers directly.
    const doc = new PDFDocument({
      size: 'A4',
      margin: MARGIN,
      info: { Title: `Invoice ${data.number}`, CreationDate: new Date('2026-01-01T00:00:00.000Z') },
    });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (error: Error) => reject(error));

    drawHeader(doc, data);
    drawCustomerBlock(doc, data);
    drawLinesTable(doc, data);
    drawTotals(doc, data);
    drawFooter(doc);

    doc.end();
  });
}

function drawHeader(doc: PDFKit.PDFDocument, data: InvoicePdfData): void {
  doc
    .fillColor(ACCENT)
    .font('Helvetica-Bold')
    .fontSize(22)
    .text('Ledgerline', MARGIN, MARGIN);
  doc
    .fillColor(MUTED)
    .font('Helvetica')
    .fontSize(9)
    .text('Invoicing & Accounting', MARGIN, doc.y + 2);
  doc
    .fillColor(INK)
    .font('Helvetica-Bold')
    .fontSize(14)
    .text(`Invoice ${data.number}`, MARGIN, doc.y + 18, { width: CONTENT_WIDTH, align: 'right' });
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(MUTED)
    .text(`Status: ${data.status.toUpperCase()}`, { align: 'right' });
  doc
    .text(`Issued: ${formatDate(data.issueDate)}   Due: ${formatDate(data.dueDate)}`, { align: 'right' });
  doc.moveTo(MARGIN, doc.y + 10).lineTo(PAGE_WIDTH - MARGIN, doc.y + 10).strokeColor('#e5e7eb').lineWidth(1).stroke();
  doc.x = MARGIN;
  doc.y += 20;
}

function drawCustomerBlock(doc: PDFKit.PDFDocument, data: InvoicePdfData): void {
  doc
    .fillColor(MUTED)
    .font('Helvetica-Bold')
    .fontSize(8)
    .text('BILL TO', MARGIN, doc.y);
  doc
    .fillColor(INK)
    .font('Helvetica-Bold')
    .fontSize(11)
    .text(data.customer.name, MARGIN, doc.y + 4);
  doc
    .fillColor(MUTED)
    .font('Helvetica')
    .fontSize(9)
    .text(data.customer.email, MARGIN, doc.y + 2);
  doc.y += 14;
}

function drawLinesTable(doc: PDFKit.PDFDocument, data: InvoicePdfData): void {
  const tableTop = doc.y;
  const colDescription = MARGIN;
  const colQuantity = MARGIN + CONTENT_WIDTH - 260;
  const colUnit = MARGIN + CONTENT_WIDTH - 160;
  const colAmount = MARGIN + CONTENT_WIDTH - 70;

  doc.font('Helvetica-Bold').fontSize(8).fillColor(MUTED);
  doc.text('DESCRIPTION', colDescription, tableTop);
  doc.text('QTY', colQuantity, tableTop, { width: 60, align: 'right' });
  doc.text('UNIT PRICE', colUnit, tableTop, { width: 80, align: 'right' });
  doc.text('AMOUNT', colAmount, tableTop, { width: 70, align: 'right' });

  let y = tableTop + 14;
  doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).strokeColor('#e5e7eb').lineWidth(1).stroke();
  y += 8;

  doc.font('Helvetica').fontSize(10).fillColor(INK);
  for (const line of data.lines) {
    const descriptionHeight = doc.heightOfString(line.description, { width: colQuantity - colDescription - 12 });
    doc.text(line.description, colDescription, y, { width: colQuantity - colDescription - 12 });
    doc.text(String(line.quantity), colQuantity, y, { width: 60, align: 'right' });
    doc.text(formatCents(line.unitPriceCents), colUnit, y, { width: 80, align: 'right' });
    doc.text(formatCents(line.amountCents), colAmount, y, { width: 70, align: 'right' });
    y += Math.max(descriptionHeight, 14) + 6;
  }

  doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).strokeColor('#e5e7eb').lineWidth(1).stroke();
  doc.x = MARGIN;
  doc.y = y + 12;
}

function drawTotals(doc: PDFKit.PDFDocument, data: InvoicePdfData): void {
  const rows: Array<[string, string, boolean]> = [
    ['Subtotal', formatCents(data.subtotalCents), false],
    ['Tax', formatCents(data.taxCents), false],
    ['Total', formatCents(data.totalCents), true],
    ['Paid', formatCents(data.paidCents), false],
    ['Balance due', formatCents(data.totalCents - data.paidCents), true],
  ];

  const labelX = MARGIN + CONTENT_WIDTH - 220;
  const valueX = MARGIN + CONTENT_WIDTH - 70;

  for (const [label, value, strong] of rows) {
    doc.font(strong ? 'Helvetica-Bold' : 'Helvetica').fontSize(strong ? 11 : 10).fillColor(strong ? INK : MUTED);
    doc.text(label, labelX, doc.y, { width: 120 });
    doc.fillColor(INK).text(value, valueX, doc.y, { width: 70, align: 'right' });
    doc.y += 6;
  }
}

function drawFooter(doc: PDFKit.PDFDocument): void {
  doc
    .fillColor(MUTED)
    .font('Helvetica')
    .fontSize(8)
    .text(
      'Ledgerline — demo document generated by the async SQS pipeline. Not a tax document.',
      MARGIN,
      doc.page.height - MARGIN,
      { width: CONTENT_WIDTH, align: 'center' },
    );
}
