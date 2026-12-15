import styled from '@emotion/styled';
import { tokens } from '../tokens.js';

/**
 * Semantic table primitives styled from tokens. Keep real <table> markup —
 * screen readers and the invoice list both depend on it.
 */

export const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-family: ${tokens.typography.fontFamily};
  font-size: ${tokens.typography.fontSize.md};
  color: ${tokens.color.ink[900]};
`;

export const Th = styled.th<{ align?: 'left' | 'right' | 'center' }>`
  text-align: ${({ align = 'left' }) => align};
  font-size: ${tokens.typography.fontSize.xs};
  font-weight: ${tokens.typography.fontWeight.semibold};
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: ${tokens.color.ink[500]};
  padding: ${tokens.space[2]} ${tokens.space[3]};
  border-bottom: 1px solid ${tokens.color.surface.border};
  background: ${tokens.color.surface.page};
`;

export const Td = styled.td<{ align?: 'left' | 'right' | 'center' }>`
  text-align: ${({ align = 'left' }) => align};
  padding: ${tokens.space[2]} ${tokens.space[3]};
  border-bottom: 1px solid ${tokens.color.surface.border};
  font-variant-numeric: tabular-nums;
`;

export const Tr = styled.tr`
  &:hover {
    background: ${tokens.color.surface.page};
  }
`;
