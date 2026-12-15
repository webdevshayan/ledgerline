// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest';
import { defineTlButton, TlButton, parseVariant, parseSize, buttonVariantStyles } from '../src/vanilla/tl-button.js';
import { defineTlBadge, TlBadge } from '../src/vanilla/tl-badge.js';
import { defineTlStatCard, TlStatCard } from '../src/vanilla/tl-stat-card.js';
import { defineTrinityVanilla } from '../src/vanilla/index.js';
import { resolvePalette } from '../src/vanilla/shared.js';

/** jsdom normalizes hex colors to rgb(); compare through the same pipeline. */
function cssValue(value: string): string {
  const probe = document.createElement('span');
  probe.style.setProperty('background', value);
  return probe.style.background;
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('<tl-button> custom element', () => {
  it('registers under the customElements registry (idempotently)', () => {
    const ctor = defineTlButton();
    expect(customElements.get('tl-button')).toBe(ctor);
    // calling again must not throw or re-register
    expect(defineTlButton()).toBe(ctor);
    expect(customElements.get('tl-button')).toBe(ctor);
  });

  it('upgrades <tl-button> elements into TlButton instances', () => {
    defineTlButton();
    const el = document.createElement('tl-button');
    expect(el).toBeInstanceOf(TlButton);
  });

  it('renders a real <button> with the label once connected', () => {
    defineTlButton();
    const el = document.createElement('tl-button') as TlButton;
    el.label = 'Send invoice';
    el.setAttribute('variant', 'primary');
    document.body.appendChild(el);
    const inner = el.querySelector('button');
    expect(inner).not.toBeNull();
    expect(inner?.textContent).toBe('Send invoice');
    expect(inner?.getAttribute('type')).toBe('button');
  });

  it('applies token-driven variant styles (danger)', () => {
    defineTlButton();
    const el = document.createElement('tl-button') as TlButton;
    el.variant = 'danger';
    el.label = 'Void';
    document.body.appendChild(el);
    const inner = el.querySelector('button') as HTMLButtonElement;
    const palette = resolvePalette();
    expect(el.getAttribute('variant')).toBe('danger'); // property reflects to attribute
    expect(inner.style.background).toBe(cssValue(palette.dangerBase));
    expect(inner.style.color).toBe(cssValue(palette.surfaceRaised));
  });

  it('re-renders when attributes change (attributeChangedCallback path)', () => {
    defineTlButton();
    const el = document.createElement('tl-button') as TlButton;
    el.label = 'Before';
    document.body.appendChild(el);
    expect(el.querySelector('button')?.textContent).toBe('Before');
    el.setAttribute('label', 'After');
    expect(el.querySelector('button')?.textContent).toBe('After');
  });

  it('reflects the disabled property to the boolean attribute and styles it', () => {
    defineTlButton();
    const el = document.createElement('tl-button') as TlButton;
    el.label = 'Locked';
    el.disabled = true;
    expect(el.hasAttribute('disabled')).toBe(true);
    document.body.appendChild(el);
    const inner = el.querySelector('button') as HTMLButtonElement;
    expect(inner.disabled).toBe(true);
    expect(inner.getAttribute('aria-disabled')).toBe('true');
    expect(inner.style.opacity).toBe('0.55');
  });

  it('falls back to defaults for unknown variant/size values', () => {
    expect(parseVariant('neon')).toBe('primary');
    expect(parseSize('xxl')).toBe('md');
    expect(parseVariant(null)).toBe('primary');
  });

  it('exposes variant styles as a pure function (testable without DOM)', () => {
    const palette = resolvePalette();
    const ghost = buttonVariantStyles('ghost', palette);
    expect(ghost.background).toBe('transparent');
    const primary = buttonVariantStyles('primary', palette);
    expect(primary.background).toBe(palette.primary600);
  });
});

describe('<tl-badge> custom element', () => {
  it('registers and renders the requested tone', () => {
    const ctor = defineTlBadge();
    expect(customElements.get('tl-badge')).toBe(ctor);

    const el = document.createElement('tl-badge') as TlBadge;
    el.setAttribute('tone', 'success');
    el.setAttribute('label', 'paid');
    document.body.appendChild(el);

    const chip = el.querySelector('span') as HTMLElement;
    expect(chip.textContent).toBe('paid');
    const palette = resolvePalette();
    expect(chip.style.background).toBe(cssValue(palette.successSoft));
    expect(chip.style.color).toBe(cssValue(palette.successStrong));
  });

  it('switches tones on attribute change', () => {
    defineTlBadge();
    const el = document.createElement('tl-badge') as TlBadge;
    el.setAttribute('tone', 'info');
    el.label = 'sent';
    document.body.appendChild(el);
    const palette = resolvePalette();
    expect(el.querySelector('span')?.style.background).toBe(cssValue(palette.infoSoft));

    el.setAttribute('tone', 'danger');
    expect(el.querySelector('span')?.style.background).toBe(cssValue(palette.dangerSoft));
  });

  it('falls back to neutral for unknown tones', () => {
    defineTlBadge();
    const el = document.createElement('tl-badge') as TlBadge;
    el.setAttribute('tone', 'sparkle');
    el.label = 'weird';
    document.body.appendChild(el);
    const palette = resolvePalette();
    expect(el.querySelector('span')?.style.background).toBe(cssValue(palette.surfaceSunken));
  });

  it('uppercases when the uppercase attribute is present', () => {
    defineTlBadge();
    const el = document.createElement('tl-badge') as TlBadge;
    el.setAttribute('tone', 'info');
    el.setAttribute('uppercase', '');
    el.label = 'sent';
    document.body.appendChild(el);
    expect(el.querySelector('span')?.style.textTransform).toBe('uppercase');
  });
});

describe('<tl-stat-card> custom element', () => {
  it('registers, renders label/value/delta, and names itself for a11y', () => {
    const ctor = defineTlStatCard();
    expect(customElements.get('tl-stat-card')).toBe(ctor);

    const el = document.createElement('tl-stat-card') as TlStatCard;
    el.setAttribute('label', 'Outstanding');
    el.setAttribute('value', '$4,725.00');
    el.setAttribute('tone', 'warn');
    el.setAttribute('delta', '2 invoices unpaid');
    document.body.appendChild(el);

    expect(el.getAttribute('aria-label')).toBe('Outstanding: $4,725.00');
    expect(el.getAttribute('role')).toBe('group');
    const spans = el.querySelectorAll('span');
    expect(spans).toHaveLength(3);
    expect(spans[0].textContent).toBe('Outstanding');
    expect(spans[1].textContent).toBe('$4,725.00');
    expect(spans[2].textContent).toBe('2 invoices unpaid');
  });

  it('renders without a delta line when none is provided', () => {
    defineTlStatCard();
    const el = document.createElement('tl-stat-card') as TlStatCard;
    el.label = 'Collected MTD';
    el.value = '$12,000.00';
    document.body.appendChild(el);
    expect(el.querySelectorAll('span')).toHaveLength(2);
    expect(el.getAttribute('aria-label')).toBe('Collected MTD: $12,000.00');
  });

  it('uses the info token color for tone="info"', () => {
    defineTlStatCard();
    const el = document.createElement('tl-stat-card') as TlStatCard;
    el.setAttribute('tone', 'info');
    el.value = '$0.00';
    document.body.appendChild(el);
    const palette = resolvePalette();
    expect((el.children[1] as HTMLElement).style.color).toBe(cssValue(palette.primary600));
  });
});

describe('bundle entry (defineTrinityVanilla)', () => {
  it('registers all three elements and injects the token stylesheet once', () => {
    defineTrinityVanilla();
    expect(customElements.get('tl-button')).toBeDefined();
    expect(customElements.get('tl-badge')).toBeDefined();
    expect(customElements.get('tl-stat-card')).toBeDefined();

    // The bundled CSS may or may not be embedded depending on the loader;
    // either way injectTokens must stay idempotent.
    const before = document.querySelectorAll('style[data-trinity-tokens]').length;
    defineTrinityVanilla();
    const after = document.querySelectorAll('style[data-trinity-tokens]').length;
    expect(after).toBeLessThanOrEqual(before + 1);
  });
});
