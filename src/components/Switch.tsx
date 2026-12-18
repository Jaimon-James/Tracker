import type { ReactNode } from 'react';

interface SwitchProps {
  id: string;
  label: ReactNode;
  description?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/** An on/off setting: the whole row is the tap target. */
export function Switch({ id, label, description, checked, onChange, disabled }: SwitchProps) {
  return (
    <div className={disabled ? 'switch-row switch-disabled' : 'switch-row'}>
      <span className="switch-text">
        <span className="switch-label" id={`${id}-label`}>
          {label}
        </span>
        {description && (
          <span className="switch-description" id={`${id}-description`}>
            {description}
          </span>
        )}
      </span>
      <button
        type="button"
        id={id}
        role="switch"
        className="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-description` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
      >
        <span className="switch-thumb" aria-hidden="true" />
      </button>
    </div>
  );
}
