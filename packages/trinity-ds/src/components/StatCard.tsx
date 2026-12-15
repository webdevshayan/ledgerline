import styled from '@emotion/styled';
import { tokens } from '../tokens.js';
import type { BadgeTone } from './Badge.js';

export interface StatCardProps {
  /** Small caption above the value, e.g. "Outstanding". */
  label: string;
  /** Preformatted value, e.g. "$4,725.00". Formatted by the caller. */
  value: string;
  /** Optional delta line, e.g. "+12% vs last month" (callers provide text). */
  delta?: string;
  tone?: BadgeTone;
  /** Accessible name for the whole stat. Defaults to `${label}: ${value}`. */
  ariaLabel?: string;
}

const tones: Record<BadgeTone, string> = {
  success: tokens.color.success.base,
  warn: tokens.color.warn.base,
  danger: tokens.color.danger.base,
  info: tokens.color.primary[600],
  neutral: tokens.color.ink[700],
};

const Root = styled.div`
  background: ${tokens.color.surface.raised};
  border: 1px solid ${tokens.color.surface.border};
  border-radius: ${tokens.radius.lg};
  box-shadow: ${tokens.shadow.sm};
  padding: ${tokens.space[4]};
  display: flex;
  flex-direction: column;
  gap: ${tokens.space[1]};
  font-family: ${tokens.typography.fontFamily};
`;

const Label = styled.span`
  font-size: ${tokens.typography.fontSize.xs};
  font-weight: ${tokens.typography.fontWeight.semibold};
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: ${tokens.color.ink[500]};
`;

const Value = styled.span<{ $tone: BadgeTone }>`
  font-size: ${tokens.typography.fontSize.xxl};
  font-weight: ${tokens.typography.fontWeight.bold};
  line-height: ${tokens.typography.lineHeight.tight};
  color: ${({ $tone }) => tones[$tone]};
  font-variant-numeric: tabular-nums;
`;

const Delta = styled.span`
  font-size: ${tokens.typography.fontSize.sm};
  color: ${tokens.color.ink[500]};
`;

/**
 * Dashboard metric card. The Ember dashboard renders the same visual with
 * `<tl-stat-card>`; both implementations read the same tokens.
 */
export function StatCard({ label, value, delta, tone = 'neutral', ariaLabel }: StatCardProps) {
  return (
    <Root role="group" aria-label={ariaLabel ?? `${label}: ${value}`}>
      <Label>{label}</Label>
      <Value $tone={tone}>{value}</Value>
      {delta ? <Delta>{delta}</Delta> : null}
    </Root>
  );
}
