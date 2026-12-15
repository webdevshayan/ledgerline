import { describe, expect, it, afterEach } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { Input } from '../src/components/Input.js';
import { Badge, invoiceStatusTone } from '../src/components/Badge.js';
import { Card, CardTitle, CardSubtitle } from '../src/components/Card.js';
import { Table, Th, Td, Tr } from '../src/components/Table.js';
import { StatCard } from '../src/components/StatCard.js';

afterEach(cleanup);

describe('<Input>', () => {
  it('associates the label with the field and exposes errors accessibly', () => {
    const { getByLabelText, getByRole } = render(
      <Input label="Amount (cents)" error="amountCents must be a positive integer" />,
    );
    const field = getByLabelText('Amount (cents)');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAttribute('aria-describedby');
    const alert = getByRole('alert');
    expect(alert.textContent).toBe('amountCents must be a positive integer');
  });

  it('renders hint text without alert semantics', () => {
    const { queryByRole } = render(<Input label="Email" hint="Used on sent invoices" />);
    expect(queryByRole('alert')).toBeNull();
  });

  it('marks required fields for assistive tech', () => {
    const { getByLabelText } = render(<Input label="Customer" required />);
    expect(getByLabelText('Customer')).toHaveAttribute('required');
  });
});

describe('<Badge>', () => {
  it('renders each tone with token-driven colors', () => {
    const { getByTestId } = render(
      <div>
        <Badge data-testid="success" tone="success">
          paid
        </Badge>
        <Badge data-testid="warn" tone="warn">
          overdue
        </Badge>
        <Badge data-testid="danger" tone="danger">
          void
        </Badge>
        <Badge data-testid="info" tone="info">
          sent
        </Badge>
        <Badge data-testid="neutral" tone="neutral">
          draft
        </Badge>
      </div>,
    );
    expect(window.getComputedStyle(getByTestId('success')).backgroundColor).toBe('rgb(220, 252, 231)'); // success.soft
    expect(window.getComputedStyle(getByTestId('warn')).backgroundColor).toBe('rgb(254, 243, 199)'); // warn.soft
    expect(window.getComputedStyle(getByTestId('danger')).backgroundColor).toBe('rgb(254, 226, 226)'); // danger.soft
    expect(window.getComputedStyle(getByTestId('info')).backgroundColor).toBe('rgb(219, 234, 254)'); // info.soft
    expect(window.getComputedStyle(getByTestId('neutral')).backgroundColor).toBe('rgb(241, 245, 249)'); // surface.sunken
  });

  it('uppercases when requested (status chips)', () => {
    const { getByText } = render(<Badge tone="info" uppercase>sent</Badge>);
    expect(window.getComputedStyle(getByText('sent')).textTransform).toBe('uppercase');
  });

  it('maps invoice statuses to canonical tones', () => {
    expect(invoiceStatusTone('paid')).toBe('success');
    expect(invoiceStatusTone('sent')).toBe('info');
    expect(invoiceStatusTone('void')).toBe('danger');
    expect(invoiceStatusTone('draft')).toBe('neutral');
    expect(invoiceStatusTone('unknown-status')).toBe('neutral');
  });
});

describe('<Card>', () => {
  it('renders a raised surface with token radius and shadow', () => {
    const { getByRole } = render(
      <Card role="region" aria-label="Invoice summary">
        <CardTitle>Invoice INV-2026-0002</CardTitle>
        <CardSubtitle>Brightline Cafe</CardSubtitle>
      </Card>,
    );
    const card = getByRole('region', { name: 'Invoice summary' });
    const style = window.getComputedStyle(card);
    expect(style.backgroundColor).toBe('rgb(255, 255, 255)');
    expect(style.borderRadius).toBe('12px'); // radius.lg
    expect(card.querySelector('h2')?.textContent).toBe('Invoice INV-2026-0002');
  });

  it('supports compact padding for dense table panels', () => {
    const { getByTestId } = render(<Card data-testid="compact" padding="sm" />);
    expect(window.getComputedStyle(getByTestId('compact')).padding).toBe('12px'); // space[3]
  });
});

describe('<Table>', () => {
  it('renders semantic table markup', () => {
    const { getByRole } = render(
      <Table>
        <thead>
          <tr>
            <Th align="right">Amount</Th>
          </tr>
        </thead>
        <tbody>
          <Tr>
            <Td align="right">$472.50</Td>
          </Tr>
        </tbody>
      </Table>,
    );
    const table = getByRole('table');
    expect(table.tagName).toBe('TABLE');
    expect(getByRole('columnheader', { name: 'Amount' })).toHaveStyle({ textAlign: 'right' });
  });

  it('aligns numeric columns to the right', () => {
    const { getByText } = render(
      <Table>
        <tbody>
          <Tr>
            <Td align="right">$472.50</Td>
          </Tr>
        </tbody>
      </Table>,
    );
    expect(window.getComputedStyle(getByText('$472.50')).textAlign).toBe('right');
  });
});

describe('<StatCard>', () => {
  it('exposes an accessible name and renders label/value/delta', () => {
    const { getByRole } = render(
      <StatCard label="Outstanding" value="$4,725.00" delta="2 invoices unpaid" tone="warn" />,
    );
    const group = getByRole('group', { name: 'Outstanding: $4,725.00' });
    expect(group.textContent).toContain('Outstanding');
    expect(group.textContent).toContain('$4,725.00');
    expect(group.textContent).toContain('2 invoices unpaid');
    // children: [label, value, delta] — the value span renders at 24px.
    expect(window.getComputedStyle(group.children[1] as HTMLElement).fontSize).toBe('24px');
  });

  it('falls back to a derived aria label without the explicit one', () => {
    const { getByRole } = render(<StatCard label="Collected MTD" value="$12,000.00" />);
    expect(getByRole('group', { name: 'Collected MTD: $12,000.00' })).toBeDefined();
  });
});
