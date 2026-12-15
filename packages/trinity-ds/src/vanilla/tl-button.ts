/**
 * <tl-button> — vanilla web component twin of the React Button primitive.
 * Attributes: variant="primary|secondary|ghost|danger", size="sm|md|lg",
 * label (button text), disabled (boolean attribute).
 *
 * Zero dependencies: styles are inline, resolved from CSS custom properties
 * (see shared.ts) with bundled token fallbacks. Property setters reflect to
 * attributes, the standard custom-element contract.
 */

import { applyStyles, resolvePalette, type TlPalette } from './shared.js';

export type TlButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type TlButtonSize = 'sm' | 'md' | 'lg';

const VARIANTS: readonly TlButtonVariant[] = ['primary', 'secondary', 'ghost', 'danger'];
const SIZES: readonly TlButtonSize[] = ['sm', 'md', 'lg'];

export function parseVariant(value: string | null): TlButtonVariant {
  return VARIANTS.includes(value as TlButtonVariant) ? (value as TlButtonVariant) : 'primary';
}

export function parseSize(value: string | null): TlButtonSize {
  return SIZES.includes(value as TlButtonSize) ? (value as TlButtonSize) : 'md';
}

export function buttonVariantStyles(variant: TlButtonVariant, palette: TlPalette): Record<string, string> {
  switch (variant) {
    case 'primary':
      return {
        background: palette.primary600,
        color: palette.surfaceRaised,
        border: `1px solid ${palette.primary600}`,
      };
    case 'secondary':
      return {
        background: palette.surfaceRaised,
        color: palette.primary600,
        border: `1px solid ${palette.surfaceBorder}`,
      };
    case 'ghost':
      return {
        background: 'transparent',
        color: palette.ink700,
        border: '1px solid transparent',
      };
    case 'danger':
      return {
        background: palette.dangerBase,
        color: palette.surfaceRaised,
        border: `1px solid ${palette.dangerBase}`,
      };
    default:
      return {};
  }
}

export function buttonSizeStyles(size: TlButtonSize, palette: TlPalette): Record<string, string> {
  switch (size) {
    case 'sm':
      return { fontSize: '13px', padding: `${palette.space1} ${palette.space2}` };
    case 'lg':
      return { fontSize: '16px', padding: `${palette.space2} ${palette.space4}` };
    case 'md':
    default:
      return { fontSize: '14px', padding: `${palette.space2} ${palette.space4}` };
  }
}

export class TlButton extends HTMLElement {
  static get observedAttributes(): string[] {
    return ['variant', 'size', 'label', 'disabled'];
  }

  connectedCallback(): void {
    this.render();
  }

  attributeChangedCallback(): void {
    this.render();
  }

  get variant(): TlButtonVariant {
    return parseVariant(this.getAttribute('variant'));
  }

  set variant(value: TlButtonVariant) {
    this.setAttribute('variant', value);
  }

  get size(): TlButtonSize {
    return parseSize(this.getAttribute('size'));
  }

  set size(value: TlButtonSize) {
    this.setAttribute('size', value);
  }

  get label(): string {
    return this.getAttribute('label') ?? '';
  }

  set label(value: string) {
    this.setAttribute('label', value);
  }

  get disabled(): boolean {
    return this.hasAttribute('disabled');
  }

  set disabled(value: boolean) {
    this.toggleAttribute('disabled', value);
  }

  /** Idempotent render into light DOM (no shadow DOM: keeps theming simple). */
  render(): void {
    this.textContent = '';
    const palette = resolvePalette();
    const button = document.createElement('button');
    button.type = 'button';

    applyStyles(button, {
      'font-family': palette.fontFamily,
      'font-weight': '500',
      'border-radius': palette.radiusMd,
      cursor: this.disabled ? 'not-allowed' : 'pointer',
      opacity: this.disabled ? '0.55' : '1',
      'align-items': 'center',
      'justify-content': 'center',
      display: 'inline-flex',
      'line-height': '1.25',
      transition: 'background 120ms ease, border-color 120ms ease',
      ...buttonVariantStyles(this.variant, palette),
      ...buttonSizeStyles(this.size, palette),
    });

    button.textContent = this.label;
    if (this.disabled) {
      button.disabled = true;
      button.setAttribute('aria-disabled', 'true');
    }
    this.appendChild(button);
  }
}

let registered = false;

/** Register `<tl-button>` (idempotent; returns the constructor). */
export function defineTlButton(): typeof TlButton {
  if (!registered && typeof customElements !== 'undefined' && !customElements.get('tl-button')) {
    customElements.define('tl-button', TlButton);
    registered = true;
  }
  return TlButton;
}
