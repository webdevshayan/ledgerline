/**
 * Shared runtime helpers for the vanilla web components. They resolve design
 * tokens through CSS custom properties first (so a re-themed app is picked
 * up live) and fall back to the bundled token constants so the components
 * render correctly even before stylesheets load — or in jsdom tests.
 */

import { readToken, tokens } from '../tokens.js';

export interface TlPalette {
  primary600: string;
  primary700: string;
  ink900: string;
  ink700: string;
  ink500: string;
  surfaceRaised: string;
  surfaceSunken: string;
  surfaceBorder: string;
  successBase: string;
  successSoft: string;
  successStrong: string;
  warnBase: string;
  warnSoft: string;
  warnStrong: string;
  dangerBase: string;
  dangerSoft: string;
  dangerStrong: string;
  infoBase: string;
  infoSoft: string;
  infoStrong: string;
  fontFamily: string;
  radiusMd: string;
  radiusFull: string;
  space1: string;
  space2: string;
  space4: string;
  shadowSm: string;
}

const FALLBACKS: TlPalette = {
  primary600: tokens.color.primary[600],
  primary700: tokens.color.primary[700],
  ink900: tokens.color.ink[900],
  ink700: tokens.color.ink[700],
  ink500: tokens.color.ink[500],
  surfaceRaised: tokens.color.surface.raised,
  surfaceSunken: tokens.color.surface.sunken,
  surfaceBorder: tokens.color.surface.border,
  successBase: tokens.color.success.base,
  successSoft: tokens.color.success.soft,
  successStrong: tokens.color.success.strong,
  warnBase: tokens.color.warn.base,
  warnSoft: tokens.color.warn.soft,
  warnStrong: tokens.color.warn.strong,
  dangerBase: tokens.color.danger.base,
  dangerSoft: tokens.color.danger.soft,
  dangerStrong: tokens.color.danger.strong,
  infoBase: tokens.color.info.base,
  infoSoft: tokens.color.info.soft,
  infoStrong: tokens.color.info.strong,
  fontFamily: tokens.typography.fontFamily,
  radiusMd: tokens.radius.md,
  radiusFull: tokens.radius.full,
  space1: tokens.space[1],
  space2: tokens.space[2],
  space4: tokens.space[4],
  shadowSm: tokens.shadow.sm,
};

const VAR_NAMES: Record<keyof TlPalette, string> = {
  primary600: '--tl-color-primary-600',
  primary700: '--tl-color-primary-700',
  ink900: '--tl-color-ink-900',
  ink700: '--tl-color-ink-700',
  ink500: '--tl-color-ink-500',
  surfaceRaised: '--tl-color-surface-raised',
  surfaceSunken: '--tl-color-surface-sunken',
  surfaceBorder: '--tl-color-surface-border',
  successBase: '--tl-color-success-base',
  successSoft: '--tl-color-success-soft',
  successStrong: '--tl-color-success-strong',
  warnBase: '--tl-color-warn-base',
  warnSoft: '--tl-color-warn-soft',
  warnStrong: '--tl-color-warn-strong',
  dangerBase: '--tl-color-danger-base',
  dangerSoft: '--tl-color-danger-soft',
  dangerStrong: '--tl-color-danger-strong',
  infoBase: '--tl-color-info-base',
  infoSoft: '--tl-color-info-soft',
  infoStrong: '--tl-color-info-strong',
  fontFamily: '--tl-font-family',
  radiusMd: '--tl-radius-md',
  radiusFull: '--tl-radius-full',
  space1: '--tl-space-1',
  space2: '--tl-space-2',
  space4: '--tl-space-4',
  shadowSm: '--tl-shadow-sm',
};

/** Resolve the runtime palette: CSS custom properties, else bundled tokens. */
export function resolvePalette(): TlPalette {
  const palette = {} as Record<keyof TlPalette, string>;
  for (const key of Object.keys(FALLBACKS) as Array<keyof TlPalette>) {
    palette[key] = readToken(VAR_NAMES[key], FALLBACKS[key]);
  }
  return palette;
}

const TONES = ['success', 'warn', 'danger', 'info', 'neutral'] as const;
export type TlTone = (typeof TONES)[number];

/** Validate a tone attribute; unknown values fall back to neutral. */
export function parseTone(value: string | null): TlTone {
  return (TONES as readonly string[]).includes(value ?? '') ? (value as TlTone) : 'neutral';
}

/** Apply a style bag with component-scoped precedence rules. */
export function applyStyles(el: HTMLElement, styles: Record<string, string>): void {
  for (const [property, value] of Object.entries(styles)) {
    el.style.setProperty(property, value);
  }
}
