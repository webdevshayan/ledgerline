import { describe, expect, it, afterEach } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { Button } from '../src/components/Button.js';

afterEach(cleanup);

describe('<Button> (React + Emotion, token-driven)', () => {
  it('renders the primary variant with the token background', () => {
    const { getByRole } = render(<Button>Save invoice</Button>);
    const button = getByRole('button', { name: 'Save invoice' });
    expect(button.tagName).toBe('BUTTON');
    // default type="button" prevents accidental form submits
    expect(button).toHaveAttribute('type', 'button');
    const style = window.getComputedStyle(button);
    expect(style.backgroundColor).toBe('rgb(29, 78, 216)'); // primary.600 #1d4ed8
    expect(style.color).toBe('rgb(255, 255, 255)');
  });

  it('renders secondary, ghost, and danger variants', () => {
    const { getByRole, unmount } = render(<Button variant="secondary">Secondary</Button>);
    expect(window.getComputedStyle(getByRole('button')).backgroundColor).toBe('rgb(255, 255, 255)');
    unmount();

    const ghost = render(<Button variant="ghost">Ghost</Button>);
    expect(window.getComputedStyle(ghost.getByRole('button')).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    ghost.unmount();

    const danger = render(<Button variant="danger">Void invoice</Button>);
    expect(window.getComputedStyle(danger.getByRole('button')).backgroundColor).toBe('rgb(220, 38, 38)'); // danger.base
    danger.unmount();
  });

  it('applies size paddings from the spacing scale', () => {
    const { getByRole } = render(<Button size="lg">Large</Button>);
    const style = window.getComputedStyle(getByRole('button'));
    expect(style.fontSize).toBe('16px');
    expect(style.paddingTop).toBe('12px'); // space[3]
    expect(style.paddingLeft).toBe('24px'); // space[6]
  });

  it('forwards refs to the underlying button element', () => {
    let captured: HTMLButtonElement | null = null;
    render(
      <Button
        ref={(node) => {
          captured = node;
        }}
      >
        Ref target
      </Button>,
    );
    expect(captured).toBeInstanceOf(HTMLButtonElement);
    expect((captured as HTMLButtonElement | null)?.tagName).toBe('BUTTON');
  });

  it('disables with the native attribute and aria-disabled', () => {
    const { getByRole } = render(<Button disabled>Locked</Button>);
    const button = getByRole('button');
    expect(button).toBeDisabled();
    expect(window.getComputedStyle(button).opacity).toBe('0.55');
  });

  it('handles clicks through the native event system', () => {
    let clicks = 0;
    const { getByRole } = render(<Button onClick={() => (clicks += 1)}>Count</Button>);
    fireEvent.click(getByRole('button'));
    expect(clicks).toBe(1);
  });

  it('supports fullWidth layout for toolbar rows', () => {
    const { getByRole } = render(<Button fullWidth>Wide</Button>);
    expect(window.getComputedStyle(getByRole('button')).width).toBe('100%');
  });
});
