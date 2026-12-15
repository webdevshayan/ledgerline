import styled from '@emotion/styled';
import { tokens } from '../tokens.js';

export type BadgeTone = 'success' | 'warn' | 'danger' | 'info' | 'neutral';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  /** Uppercase compact status chips, e.g. invoice statuses. */
  uppercase?: boolean;
}

const toneStyles: Record<BadgeTone, string> = {
  success: `
    background: ${tokens.color.success.soft};
    color: ${tokens.color.success.strong};
  `,
  warn: `
    background: ${tokens.color.warn.soft};
    color: ${tokens.color.warn.strong};
  `,
  danger: `
    background: ${tokens.color.danger.soft};
    color: ${tokens.color.danger.strong};
  `,
  info: `
    background: ${tokens.color.info.soft};
    color: ${tokens.color.info.strong};
  `,
  neutral: `
    background: ${tokens.color.surface.sunken};
    color: ${tokens.color.ink[700]};
  `,
};

const StyledBadge = styled.span<{ $tone: BadgeTone; $uppercase: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: ${tokens.space[1]};
  padding: 2px ${tokens.space[2]};
  border-radius: ${tokens.radius.full};
  font-family: ${tokens.typography.fontFamily};
  font-size: ${tokens.typography.fontSize.xs};
  font-weight: ${tokens.typography.fontWeight.semibold};
  line-height: ${tokens.typography.lineHeight.tight};
  white-space: nowrap;
  text-transform: ${({ $uppercase }) => ($uppercase ? 'uppercase' : 'none')};
  letter-spacing: ${({ $uppercase }) => ($uppercase ? '0.04em' : 'normal')};
  ${({ $tone }) => toneStyles[$tone]}
`;

/**
 * Status chip. In Ledgerline the invoice dashboard uses uppercase badges:
 * draft (neutral), sent (info), paid (success), void (danger).
 */
export function Badge({ tone = 'neutral', uppercase = false, children, ...rest }: BadgeProps) {
  return (
    <StyledBadge $tone={tone} $uppercase={uppercase} {...rest}>
      {children}
    </StyledBadge>
  );
}

/** Map an invoice status to the canonical badge tone used across the app. */
export function invoiceStatusTone(status: string): BadgeTone {
  switch (status) {
    case 'paid':
      return 'success';
    case 'sent':
      return 'info';
    case 'void':
      return 'danger';
    case 'draft':
    default:
      return 'neutral';
  }
}
