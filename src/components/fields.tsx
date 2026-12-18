import type { HTMLAttributes, ReactNode } from 'react';
import { Icon } from './Icon';

/*
 * Form fields. Values are kept as text while typing and validated on submit, so each
 * field shows its own message. The `id` of a field is also the target for focusing
 * the first field with an error.
 */

interface FieldBaseProps {
  id: string;
  label: ReactNode;
  optional?: boolean;
  hint?: ReactNode;
  error?: string;
  /** Something to check, e.g. a value a scan couldn't read. Shown in amber when there's no error. */
  flag?: string;
}

function describedBy(id: string, hint: ReactNode, error: string | undefined, flag?: string) {
  const ids = [
    error && `${id}-error`,
    !error && flag && `${id}-flag`,
    hint && `${id}-hint`,
  ].filter(Boolean);
  return ids.length > 0 ? ids.join(' ') : undefined;
}

function fieldClass(base: string, error?: string, flag?: string) {
  return `${base}${error ? ' field-invalid' : flag ? ' field-flagged' : ''}`;
}

function FieldMessages({ id, hint, error, flag }: Pick<FieldBaseProps, 'id' | 'hint' | 'error' | 'flag'>) {
  return (
    <>
      {error && (
        <p className="field-error" id={`${id}-error`}>
          <Icon name="alert" size={16} />
          <span>{error}</span>
        </p>
      )}
      {!error && flag && (
        <p className="field-flag" id={`${id}-flag`}>
          <Icon name="info" size={16} />
          <span>{flag}</span>
        </p>
      )}
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </>
  );
}

function OptionalTag({ optional }: { optional?: boolean }) {
  return optional ? (
    <span className="field-optional">
      <span className="visually-hidden">, </span>optional
    </span>
  ) : null;
}

interface InputFieldProps extends FieldBaseProps {
  value: string;
  onChange: (value: string) => void;
  /** Unit shown at the end of the input, e.g. "kg". Screen readers hear it with the label. */
  suffix?: string;
  placeholder?: string;
  autoComplete?: string;
  maxLength?: number;
  enterKeyHint?: HTMLAttributes<HTMLInputElement>['enterKeyHint'];
  /** Focus on open, e.g. the main field of a quick-log screen. */
  autoFocus?: boolean;
}

function InputField({
  id,
  label,
  optional,
  hint,
  error,
  flag,
  value,
  onChange,
  suffix,
  type,
  inputMode,
  min,
  max,
  ...inputProps
}: InputFieldProps & {
  type: 'text' | 'date';
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];
  min?: string;
  max?: string;
}) {
  return (
    <div className={fieldClass('field', error, flag)}>
      <label className="field-label" htmlFor={id}>
        {label}
        {suffix && <span className="visually-hidden"> ({suffix})</span>}
        <OptionalTag optional={optional} />
      </label>
      <div className="input-wrap">
        <input
          {...inputProps}
          id={id}
          className="input"
          type={type}
          inputMode={inputMode}
          min={min}
          max={max}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error, flag)}
        />
        {suffix && (
          <span className="input-suffix" aria-hidden="true">
            {suffix}
          </span>
        )}
      </div>
      <FieldMessages id={id} hint={hint} error={error} flag={flag} />
    </div>
  );
}

export function TextField(props: InputFieldProps) {
  return <InputField {...props} type="text" />;
}

/** A number typed as text, so "72,5" can be accepted and explained instead of silently dropped. */
export function NumberField({
  wholeNumber,
  ...props
}: InputFieldProps & { /** Shows a keypad without a decimal point. */ wholeNumber?: boolean }) {
  return (
    <InputField
      autoComplete="off"
      {...props}
      type="text"
      inputMode={wholeNumber ? 'numeric' : 'decimal'}
    />
  );
}

export function DateField(props: InputFieldProps & { min?: string; max?: string }) {
  return <InputField {...props} type="date" />;
}

/** A dropdown for a fixed set of choices. */
export function SelectField<T extends string>({
  id,
  label,
  optional,
  hint,
  error,
  flag,
  value,
  options,
  onChange,
}: FieldBaseProps & {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className={fieldClass('field', error, flag)}>
      <label className="field-label" htmlFor={id}>
        {label}
        <OptionalTag optional={optional} />
      </label>
      <select
        id={id}
        className="input select"
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error, flag)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <FieldMessages id={id} hint={hint} error={error} flag={flag} />
    </div>
  );
}

/** Multi-line text, e.g. one form cue per line. */
export function TextAreaField({
  id,
  label,
  optional,
  hint,
  error,
  flag,
  value,
  onChange,
  rows = 4,
  maxLength,
  placeholder,
}: FieldBaseProps & {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  maxLength?: number;
  placeholder?: string;
}) {
  return (
    <div className={fieldClass('field', error, flag)}>
      <label className="field-label" htmlFor={id}>
        {label}
        <OptionalTag optional={optional} />
      </label>
      <textarea
        id={id}
        className="input textarea"
        rows={rows}
        maxLength={maxLength}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error, flag)}
      />
      <FieldMessages id={id} hint={hint} error={error} flag={flag} />
    </div>
  );
}

export interface RadioOption<T extends string> {
  value: T;
  label: string;
  description?: string;
}

interface RadioCardsProps<T extends string> extends FieldBaseProps {
  /** Shared name of the radio inputs. */
  name: string;
  options: readonly RadioOption<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  /** Two cards per row for short labels; one per row when there are descriptions. */
  columns?: 1 | 2;
  /** Shows a "Clear" button, so an optional choice can be undone. */
  onClear?: () => void;
}

/** Radio buttons shown as large cards; the whole card is the tap target. */
export function RadioCards<T extends string>({
  id,
  label,
  optional,
  hint,
  error,
  name,
  options,
  value,
  onChange,
  columns = 1,
  onClear,
}: RadioCardsProps<T>) {
  return (
    <fieldset
      className={error ? 'field radio-field field-invalid' : 'field radio-field'}
      aria-describedby={describedBy(id, hint, error)}
    >
      <legend className="field-label">
        {label}
        <OptionalTag optional={optional} />
      </legend>
      <div className={columns === 2 ? 'radio-cards radio-cards-2' : 'radio-cards'}>
        {options.map((option, index) => (
          <label key={option.value} className="radio-card">
            <input
              type="radio"
              id={index === 0 ? id : undefined}
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span className="radio-card-text">
              <span className="radio-card-label">{option.label}</span>
              {option.description && (
                <span className="radio-card-description">{option.description}</span>
              )}
            </span>
          </label>
        ))}
      </div>
      <FieldMessages id={id} hint={hint} error={error} />
      {onClear && value !== undefined && (
        <button type="button" className="btn btn-ghost btn-sm field-clear" onClick={onClear}>
          Clear choice
        </button>
      )}
    </fieldset>
  );
}
