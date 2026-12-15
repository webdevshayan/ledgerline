/**
 * Vanilla web-component entrypoint. Bundle with:
 *
 *   esbuild src/vanilla/index.ts --bundle --format=iife \
 *     --loader:.css=text --outfile=dist/trinity-vanilla.iife.js
 *
 * The IIFE registers <tl-button>, <tl-badge>, and <tl-stat-card> and injects
 * the token stylesheet (from tokens-generated.css, which mirrors tokens.ts)
 * exactly once per document.
 */

import tokensCssText from './tokens-generated.css';
import { defineTlButton, TlButton } from './tl-button.js';
import { defineTlBadge, TlBadge } from './tl-badge.js';
import { defineTlStatCard, TlStatCard } from './tl-stat-card.js';

export { TlButton, TlBadge, TlStatCard };
export type { TlButtonVariant, TlButtonSize } from './tl-button.js';
export type { TlTone } from './shared.js';
export { resolvePalette, parseTone } from './shared.js';

/** Inject the `--tl-*` custom properties once per document. */
export function injectTokens(): void {
  if (typeof document === 'undefined') return;
  if (typeof tokensCssText !== 'string' || tokensCssText.length === 0) return;
  if (document.querySelector('style[data-trinity-tokens]')) return;
  const style = document.createElement('style');
  style.setAttribute('data-trinity-tokens', '');
  style.textContent = tokensCssText;
  document.head.appendChild(style);
}

/** Register all Trinity-style vanilla elements (idempotent). */
export function defineTrinityVanilla(): void {
  injectTokens();
  defineTlButton();
  defineTlBadge();
  defineTlStatCard();
}

// Auto-register when the IIFE bundle loads (browser). Skipped in tests/SSR
// where importers call defineTrinityVanilla() explicitly.
if (typeof customElements !== 'undefined' && typeof document !== 'undefined') {
  defineTrinityVanilla();
}
