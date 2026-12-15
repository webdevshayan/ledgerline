/**
 * <tl-stat-card> — vanilla dashboard metric card, the twin of the React
 * StatCard. Attributes: label, value, tone="success|warn|danger|info|neutral",
 * and an optional delta line. Used by the Ember dashboard for outstanding /
 * overdue / collected MTD metrics.
 */

import { applyStyles, parseTone, resolvePalette, type TlTone } from './shared.js';

export class TlStatCard extends HTMLElement {
  static get observedAttributes(): string[] {
    return ['label', 'value', 'tone', 'delta'];
  }

  connectedCallback(): void {
    this.render();
  }

  attributeChangedCallback(): void {
    this.render();
  }

  get label(): string {
    return this.getAttribute('label') ?? '';
  }

  set label(value: string) {
    this.setAttribute('label', value);
  }

  get value(): string {
    return this.getAttribute('value') ?? '';
  }

  set value(value: string) {
    this.setAttribute('value', value);
  }

  get tone(): TlTone {
    return parseTone(this.getAttribute('tone'));
  }

  set tone(value: TlTone) {
    this.setAttribute('tone', value);
  }

  get delta(): string {
    return this.getAttribute('delta') ?? '';
  }

  set delta(value: string) {
    if (value === '') this.removeAttribute('delta');
    else this.setAttribute('delta', value);
  }

  render(): void {
    this.textContent = '';
    const palette = resolvePalette();

    const toneColors: Record<TlTone, string> = {
      success: palette.successBase,
      warn: palette.warnBase,
      danger: palette.dangerBase,
      info: palette.primary600,
      neutral: palette.ink700,
    };

    applyStyles(this, {
      display: 'flex',
      'flex-direction': 'column',
      gap: palette.space1,
      background: palette.surfaceRaised,
      border: `1px solid ${palette.surfaceBorder}`,
      'border-radius': '12px',
      'box-shadow': palette.shadowSm,
      padding: palette.space4,
      'font-family': palette.fontFamily,
    });

    const label = document.createElement('span');
    applyStyles(label, {
      'font-size': '12px',
      'font-weight': '600',
      'text-transform': 'uppercase',
      'letter-spacing': '0.04em',
      color: palette.ink500,
    });
    label.textContent = this.label;

    const value = document.createElement('span');
    applyStyles(value, {
      'font-size': '24px',
      'font-weight': '700',
      'line-height': '1.25',
      color: toneColors[this.tone],
      'font-variant-numeric': 'tabular-nums',
    });
    value.textContent = this.value;

    this.appendChild(label);
    this.appendChild(value);

    if (this.delta !== '') {
      const delta = document.createElement('span');
      applyStyles(delta, {
        'font-size': '13px',
        color: palette.ink500,
      });
      delta.textContent = this.delta;
      this.appendChild(delta);
    }

    // Expose the computed accessible name for tests and screen readers.
    this.setAttribute('role', 'group');
    this.setAttribute('aria-label', `${this.label}: ${this.value}`);
  }
}

let registered = false;

/** Register `<tl-stat-card>` (idempotent; returns the constructor). */
export function defineTlStatCard(): typeof TlStatCard {
  if (!registered && typeof customElements !== 'undefined' && !customElements.get('tl-stat-card')) {
    customElements.define('tl-stat-card', TlStatCard);
    registered = true;
  }
  return TlStatCard;
}
