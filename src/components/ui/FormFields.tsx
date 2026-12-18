import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { DropdownSelect, type SelectOption } from './DropdownSelect';

export type { SelectOption } from './DropdownSelect';

interface FieldWrapperProps {
  id: string;
  label: string;
  required?: boolean;
  hideOptionalLabel?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}

function FieldWrapper({
  id,
  label,
  required,
  hideOptionalLabel = false,
  hint,
  error,
  children,
}: FieldWrapperProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        id={`${id}-label`}
        htmlFor={id}
        className="text-sm font-medium text-on-surface flex items-center gap-1"
      >
        <span>{label}</span>
        {required ? (
          <span className="text-primary" aria-hidden="true">
            *
          </span>
        ) : !hideOptionalLabel ? (
          <span className="text-xs font-normal text-muted">(opcional)</span>
        ) : null}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-danger font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

const controlBaseClass =
  'w-full rounded-lg bg-surface-raised border text-on-surface placeholder:text-muted px-3 py-2.5 text-sm min-h-[44px] transition-colors disabled:opacity-60 disabled:cursor-not-allowed';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hideOptionalLabel?: boolean;
  hint?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hideOptionalLabel, hint, error, required, id, className = '', ...props },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <FieldWrapper
      id={fieldId}
      label={label}
      required={required}
      hideOptionalLabel={hideOptionalLabel}
      hint={hint}
      error={error}
    >
      <input
        ref={ref}
        id={fieldId}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`${controlBaseClass} ${error ? 'border-danger' : 'border-outline-strong hover:border-muted'} ${className}`}
        {...props}
      />
    </FieldWrapper>
  );
});

interface SelectProps {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  required?: boolean;
  hideOptionalLabel?: boolean;
  disabled?: boolean;
  hint?: string;
  error?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
  className?: string;
}

export function Select({
  id,
  label,
  value,
  onChange,
  options,
  placeholder,
  required,
  hideOptionalLabel,
  disabled,
  hint,
  error,
  searchable,
  searchPlaceholder,
  emptyMessage,
  className = '',
}: SelectProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <FieldWrapper
      id={fieldId}
      label={label}
      required={required}
      hideOptionalLabel={hideOptionalLabel}
      hint={hint}
      error={error}
    >
      <DropdownSelect
        id={fieldId}
        value={value}
        onChange={onChange}
        options={options}
        placeholder={placeholder}
        disabled={disabled}
        error={Boolean(error)}
        ariaLabel={label}
        ariaLabelledBy={`${fieldId}-label`}
        ariaDescribedBy={describedBy}
        searchable={searchable}
        searchPlaceholder={searchPlaceholder}
        emptyMessage={emptyMessage}
        className={className}
      />
    </FieldWrapper>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hideOptionalLabel?: boolean;
  hint?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hideOptionalLabel, hint, error, required, id, rows = 3, className = '', ...props },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <FieldWrapper
      id={fieldId}
      label={label}
      required={required}
      hideOptionalLabel={hideOptionalLabel}
      hint={hint}
      error={error}
    >
      <textarea
        ref={ref}
        id={fieldId}
        rows={rows}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`${controlBaseClass} min-h-[88px] ${error ? 'border-danger' : 'border-outline-strong hover:border-muted'} ${className}`}
        {...props}
      />
    </FieldWrapper>
  );
});
