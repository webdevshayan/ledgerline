import { forwardRef } from 'react';
import styled from '@emotion/styled';
import { tokens } from '../tokens.js';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

interface StyledProps {
  $variant: ButtonVariant;
  $size: ButtonSize;
  $fullWidth: boolean;
}

const sizeStyles: Record<ButtonSize, string> = {
  sm: `
    font-size: ${tokens.typography.fontSize.sm};
    padding: ${tokens.space[1]} ${tokens.space[3]};
  `,
  md: `
    font-size: ${tokens.typography.fontSize.md};
    padding: ${tokens.space[2]} ${tokens.space[4]};
  `,
  lg: `
    font-size: ${tokens.typography.fontSize.lg};
    padding: ${tokens.space[3]} ${tokens.space[6]};
  `,
};

const variantStyles: Record<ButtonVariant, string> = {
  primary: `
    background: ${tokens.color.primary[600]};
    color: ${tokens.color.surface.raised};
    border: 1px solid ${tokens.color.primary[600]};
    &:hover:not(:disabled) { background: ${tokens.color.primary[700]}; }
  `,
  secondary: `
    background: ${tokens.color.surface.raised};
    color: ${tokens.color.primary[600]};
    border: 1px solid ${tokens.color.surface.border};
    &:hover:not(:disabled) { border-color: ${tokens.color.primary[300]}; background: ${tokens.color.primary[50]}; }
  `,
  ghost: `
    background: transparent;
    color: ${tokens.color.ink[700]};
    border: 1px solid transparent;
    &:hover:not(:disabled) { background: ${tokens.color.surface.sunken}; }
  `,
  danger: `
    background: ${tokens.color.danger.base};
    color: ${tokens.color.surface.raised};
    border: 1px solid ${tokens.color.danger.base};
    &:hover:not(:disabled) { background: ${tokens.color.danger.strong}; }
  `,
};

const StyledButton = styled.button<StyledProps>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${tokens.space[2]};
  border-radius: ${tokens.radius.md};
  font-family: ${tokens.typography.fontFamily};
  font-weight: ${tokens.typography.fontWeight.medium};
  line-height: ${tokens.typography.lineHeight.tight};
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
  width: ${({ $fullWidth }) => ($fullWidth ? '100%' : 'auto')};
  ${({ $variant }) => variantStyles[$variant]}
  ${({ $size }) => sizeStyles[$size]}
  &:focus-visible {
    outline: 2px solid ${tokens.color.primary[500]};
    outline-offset: 2px;
  }
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

/**
 * Trinity-style button primitive. Same visual contract as `<tl-button>` in
 * the vanilla implementation: variants primary/secondary/ghost/danger,
 * sizes sm/md/lg, driven entirely by design tokens.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', fullWidth = false, type = 'button', ...rest },
  ref,
) {
  return (
    <StyledButton
      ref={ref}
      $variant={variant}
      $size={size}
      $fullWidth={fullWidth}
      type={type}
      {...rest}
    />
  );
});
