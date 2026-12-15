/**
 * <tl-badge> — vanilla status chip twin of the React Badge primitive.
 * Attributes: tone="success|warn|danger|info|neutral", label, uppercase.
 * Unknown tones fall back to neutral (parseTone in shared.ts).
 */

import { applyStyles, parseTone, resolvePalette, type TlTone } from './shared.js';

export class TlBadge extends HTMLElement {
  static get observedAttributes(): string[] {
    return ['tone', 'label', 'uppercase'];
  }

  connectedCallback(): void {
    this.render();
  }

  attributeChangedCallback(): void {
    this.render();
  }

  get tone(): TlTone {
    return parseTone(this.getAttribute('tone'));
  }

  set tone(value: TlTone) {
    this.setAttribute('tone', value);
  }

  get label(): string {
    return this.getAttribute('label') ?? '';
  }

  set label(value: string) {
    this.setAttribute('label', value);
  }

  get uppercase(): boolean {
    return this.hasAttribute('uppercase');
  }

  set uppercase(value: boolean) {
    this.toggleAttribute('uppercase', value);
  }

  render(): void {
    this.textContent = '';
    const palette = resolvePalette();
    const chip = document.createElement('span');

    const toneStyles: Record<string, Record<string, string>> = {
      success: { background: palette.successSoft, color: palette.successStrong },
      warn: { background: palette.warnSoft, color: palette.warnStrong },
      danger: { background: palette.dangerSoft, color: palette.dangerStrong },
      info: { background: palette.infoSoft, color: palette.infoStrong },
      neutral: { background: palette.surfaceSunken, color: palette.ink700 },
    };

    applyStyles(chip, {
      display: 'inline-flex',
      'align-items': 'center',
      padding: `2px ${palette.space2}`,
      'border-radius': palette.radiusFull,
      'font-family': palette.fontFamily,
      'font-size': '12px',
      'font-weight': '600',
      'line-height': '1.25',
      'white-space': 'nowrap',
      ...(this.uppercase
        ? { 'text-transform': 'uppercase', 'letter-spacing': '0.04em' }
        : {}),
      ...toneStyles[this.tone],
    });

    chip.textContent = this.label;
    this.appendChild(chip);
  }
}

let registered = false;

/** Register `<tl-badge>` (idempotent; returns the constructor). */
export function defineTlBadge(): typeof TlBadge {
  if (!registered && typeof customElements !== 'undefined' && !customElements.get('tl-badge')) {
    customElements.define('tl-badge', TlBadge);
    registered = true;
  }
  return TlBadge;
}
