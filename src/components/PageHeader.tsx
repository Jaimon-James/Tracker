import type { ReactNode } from 'react';
import { goBack } from '../app/router';
import { Icon } from './Icon';

interface PageHeaderProps {
  title: string;
  subtitle?: ReactNode;
  /** Shows a back button; the value is where to go when there is no history to go back to. */
  backTo?: string;
  /** Replaces the back button's default (going back in history), e.g. for a step within a screen. */
  onBack?: () => void;
  actions?: ReactNode;
}

export function PageHeader({ title, subtitle, backTo, onBack, actions }: PageHeaderProps) {
  return (
    <header className="page-header">
      {(backTo || onBack) && (
        <button
          type="button"
          className="icon-btn"
          aria-label="Back"
          onClick={() => (onBack ? onBack() : goBack(backTo))}
        >
          <Icon name="chevronLeft" size={24} />
        </button>
      )}
      <div className="page-header-text">
        <h1>{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  );
}
