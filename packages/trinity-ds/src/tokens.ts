/**
 * Ledgerline design tokens — the single source of truth for the whole UI.
 *
 * Rule enforced in review: nothing in `apps/web` or the React components may
 * hard-code a color, spacing value, radius, or font size. Everything reads
 * from this module (React + Emotion) or from the CSS custom properties it
 * generates (`src/tokens.css` + `src/vanilla/tokens-generated.css`), which
 * mirror these exact values — and a test keeps them in lockstep.
 *
 * Naming: "Trinity-style" conventions (token-first primitives, consistent
 * variants/sizes across React and vanilla implementations). This is NOT the
 * trademarked 10Pearls Trinity design system; it is a compatible *style*.
 */

export const tokens = {
  color: {
    primary: {
      50: '#eef4ff',
      100: '#dfe9ff',
      200: '#c5d7ff',
      300: '#a1bcfc',
      400: '#7b99f8',
      500: '#5b77f2',
      600: '#1d4ed8',
      700: '#1e40af',
      800: '#1e3a8a',
      900: '#172554',
    },
    ink: {
      900: '#0f172a',
      700: '#334155',
      500: '#64748b',
      300: '#cbd5e1',
    },
    surface: {
      page: '#f8fafc',
      raised: '#ffffff',
      sunken: '#f1f5f9',
      border: '#e2e8f0',
    },
    success: {
      base: '#16a34a',
      soft: '#dcfce7',
      strong: '#166534',
    },
    warn: {
      base: '#d97706',
      soft: '#fef3c7',
      strong: '#92400e',
    },
    danger: {
      base: '#dc2626',
      soft: '#fee2e2',
      strong: '#991b1b',
    },
    info: {
      base: '#1d4ed8',
      soft: '#dbeafe',
      strong: '#1e3a8a',
    },
  },
  space: {
    1: '4px',
    2: '8px',
    3: '12px',
    4: '16px',
    5: '20px',
    6: '24px',
    8: '32px',
    12: '48px',
  },
  radius: {
    sm: '4px',
    md: '8px',
    lg: '12px',
    full: '9999px',
  },
  typography: {
    fontFamily:
      "'Inter', 'Segoe UI', 'Helvetica Neue', Arial, system-ui, -apple-system, sans-serif",
    fontFamilyMono: "'JetBrains Mono', 'SFMono-Regular', Consolas, 'Liberation Mono', monospace",
    fontSize: {
      xs: '12px',
      sm: '13px',
      md: '14px',
      lg: '16px',
      xl: '20px',
      xxl: '24px',
    },
    fontWeight: {
      regular: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
    },
    lineHeight: {
      tight: 1.25,
      normal: 1.5,
      relaxed: 1.75,
    },
  },
  shadow: {
    sm: '0 1px 2px rgba(15, 23, 42, 0.06)',
    md: '0 2px 8px rgba(15, 23, 42, 0.08)',
    lg: '0 8px 24px rgba(15, 23, 42, 0.12)',
  },
} as const;

export type Tokens = typeof tokens;

/** Canonical `--tl-*` custom property names for every token leaf. */
export type CssVariableName =
  | `--tl-color-${string}`
  | `--tl-space-${string}`
  | `--tl-radius-${string}`
  | `--tl-font-${string}`
  | `--tl-shadow-${string}`;

/** Flatten the token tree into `--tl-*` custom properties (kebab-case keys). */
export function cssVariables(): Record<CssVariableName, string> & Record<string, string> {
  const vars: Record<string, string> = {};
  const push = (prefix: string, value: unknown): void => {
    if (typeof value === 'string' || typeof value === 'number') {
      vars[`--tl-${prefix}`] = String(value);
      return;
    }
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      push(`${prefix}${prefix === '' ? '' : '-'}${kebab(key)}`, child);
    }
  };

  push('color-primary', tokens.color.primary);
  push('color-ink', tokens.color.ink);
  push('color-surface', tokens.color.surface);
  push('color-success', tokens.color.success);
  push('color-warn', tokens.color.warn);
  push('color-danger', tokens.color.danger);
  push('color-info', tokens.color.info);
  push('space', tokens.space);
  push('radius', tokens.radius);
  push('font-family', tokens.typography.fontFamily);
  push('font-family-mono', tokens.typography.fontFamilyMono);
  push('font-size', tokens.typography.fontSize);
  push('font-weight', tokens.typography.fontWeight);
  push('line-height', tokens.typography.lineHeight);
  push('shadow', tokens.shadow);

  return vars as Record<CssVariableName, string> & Record<string, string>;
}

function kebab(input: string): string {
  return input.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

/**
 * Read a token from the document's CSS custom properties at runtime, falling
 * back to the bundled constants when the stylesheet is unavailable (jsdom
 * tests, SSR, before stylesheet load). This is what lets the vanilla web
 * components and the React components consume literally the same values.
 */
export function readToken(varName: CssVariableName | string, fallback: string): string {
  if (typeof document !== 'undefined' && typeof window !== 'undefined') {
    try {
      const value = window.getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
      if (value !== '') return value;
    } catch {
      // getComputedStyle unavailable in this environment — use the fallback.
    }
  }
  return fallback;
}
