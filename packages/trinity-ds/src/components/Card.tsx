import styled from '@emotion/styled';
import { tokens } from '../tokens.js';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  /** Subtle border emphasis for interactive cards. */
  interactive?: boolean;
}

const paddings = {
  none: '0',
  sm: tokens.space[3],
  md: tokens.space[4],
  lg: tokens.space[6],
} as const;

const StyledCard = styled.div<{ $padding: keyof typeof paddings; $interactive: boolean }>`
  background: ${tokens.color.surface.raised};
  border: 1px solid ${tokens.color.surface.border};
  border-radius: ${tokens.radius.lg};
  box-shadow: ${tokens.shadow.sm};
  padding: ${({ $padding }) => paddings[$padding]};
  font-family: ${tokens.typography.fontFamily};
  color: ${tokens.color.ink[900]};
  ${({ $interactive }) =>
    $interactive
      ? `cursor: pointer;
         transition: box-shadow 120ms ease, border-color 120ms ease;
         &:hover { box-shadow: ${tokens.shadow.md}; border-color: ${tokens.color.primary[300]}; }
         &:focus-visible { outline: 2px solid ${tokens.color.primary[500]}; outline-offset: 2px; }`
      : ''}
`;

/** Surface primitive: every panel/stat/table in Ledgerline sits on a Card. */
export function Card({ padding = 'md', interactive = false, ...rest }: CardProps) {
  return <StyledCard $padding={padding} $interactive={interactive} {...rest} />;
}

export const CardTitle = styled.h2`
  margin: 0 0 ${tokens.space[3]};
  font-size: ${tokens.typography.fontSize.lg};
  font-weight: ${tokens.typography.fontWeight.semibold};
  color: ${tokens.color.ink[900]};
  line-height: ${tokens.typography.lineHeight.tight};
`;

export const CardSubtitle = styled.p`
  margin: 0 0 ${tokens.space[4]};
  font-size: ${tokens.typography.fontSize.sm};
  color: ${tokens.color.ink[500]};
`;
