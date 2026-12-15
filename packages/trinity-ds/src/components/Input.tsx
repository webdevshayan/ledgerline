import { forwardRef, useId } from 'react';
import styled from '@emotion/styled';
import { tokens } from '../tokens.js';

export type InputSize = 'sm' | 'md' | 'lg';

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  error?: string;
  hint?: string;
  inputSize?: InputSize;
}

const fieldSizes: Record<InputSize, string> = {
  sm: `font-size: ${tokens.typography.fontSize.sm}; padding: ${tokens.space[1]} ${tokens.space[2]};`,
  md: `font-size: ${tokens.typography.fontSize.md}; padding: ${tokens.space[2]} ${tokens.space[3]};`,
  lg: `font-size: ${tokens.typography.fontSize.lg}; padding: ${tokens.space[3]} ${tokens.space[4]};`,
};

const StyledField = styled.input<{ $invalid: boolean; $inputSize: InputSize }>`
  width: 100%;
  box-sizing: border-box;
  border-radius: ${tokens.radius.md};
  border: 1px solid ${({ $invalid }) => ($invalid ? tokens.color.danger.base : tokens.color.surface.border)};
  background: ${tokens.color.surface.raised};
  color: ${tokens.color.ink[900]};
  font-family: ${tokens.typography.fontFamily};
  ${({ $inputSize }) => fieldSizes[$inputSize]}
  transition: border-color 120ms ease, box-shadow 120ms ease;
  &::placeholder {
    color: ${tokens.color.ink[300]};
  }
  &:focus-visible {
    outline: none;
    border-color: ${tokens.color.primary[500]};
    box-shadow: 0 0 0 3px ${tokens.color.primary[100]};
  }
  &:disabled {
    background: ${tokens.color.surface.sunken};
    cursor: not-allowed;
  }
  ${({ $invalid }) =>
    $invalid ? `&:focus-visible { border-color: ${tokens.color.danger.base}; box-shadow: 0 0 0 3px ${tokens.color.danger.soft}; }` : ''}
`;

const Label = styled.label`
  display: block;
  font-size: ${tokens.typography.fontSize.sm};
  font-weight: ${tokens.typography.fontWeight.medium};
  color: ${tokens.color.ink[700]};
  margin-bottom: ${tokens.space[1]};
`;

const HelperText = styled.span<{ $tone: 'error' | 'hint' }>`
  display: block;
  font-size: ${tokens.typography.fontSize.xs};
  margin-top: ${tokens.space[1]};
  color: ${({ $tone }) => ($tone === 'error' ? tokens.color.danger.strong : tokens.color.ink[500])};
`;

const Wrapper = styled.div`
  width: 100%;
`;

/**
 * Trinity-style input primitive with label + error wiring done right:
 * the label is linked via htmlFor/id and the error is exposed through
 * aria-invalid + aria-describedby.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, inputSize = 'md', id, ...rest },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helperId = error || hint ? `${inputId}-helper` : undefined;

  return (
    <Wrapper>
      {label ? <Label htmlFor={inputId}>{label}</Label> : null}
      <StyledField
        ref={ref}
        id={inputId}
        $invalid={Boolean(error)}
        $inputSize={inputSize}
        aria-invalid={error ? true : undefined}
        aria-describedby={helperId}
        {...rest}
      />
      {error ? (
        <HelperText $tone="error" id={helperId} role="alert">
          {error}
        </HelperText>
      ) : hint ? (
        <HelperText $tone="hint" id={helperId}>
          {hint}
        </HelperText>
      ) : null}
    </Wrapper>
  );
});
