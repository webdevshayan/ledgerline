/**
 * @ledgerline/trinity-ds — public surface.
 *
 * Trinity-style design system for Ledgerline: token-first primitives in two
 * flavors sharing one source of truth:
 * - React + Emotion components (this index).
 * - Dependency-free vanilla web components (./vanilla).
 *
 * "Trinity-style" means the conventions (token-first, consistent variants,
 * a11y-first primitives) — not the trademarked 10Pearls Trinity system.
 */

export { tokens, cssVariables, readToken } from './tokens.js';
export type { Tokens, CssVariableName } from './tokens.js';

export { Button } from './components/Button.js';
export type { ButtonProps, ButtonVariant, ButtonSize } from './components/Button.js';

export { Input } from './components/Input.js';
export type { InputProps, InputSize } from './components/Input.js';

export { Badge, invoiceStatusTone } from './components/Badge.js';
export type { BadgeProps, BadgeTone } from './components/Badge.js';

export { Card, CardTitle, CardSubtitle } from './components/Card.js';
export type { CardProps } from './components/Card.js';

export { Table, Th, Td, Tr } from './components/Table.js';

export { StatCard } from './components/StatCard.js';
export type { StatCardProps } from './components/StatCard.js';
