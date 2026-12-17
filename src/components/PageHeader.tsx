import type { ReactNode } from 'react';
import { goBack } from '../app/router';
import { Icon } from './Icon';

interface PageHeaderProps {
  title: string;
  subtitle?: ReactNode;
  /** Shows a back button; the value is where to go when there is no history to go back to. */
  backTo?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, subtitle, backTo, actions }: PageHeaderProps) {
  return (
    <header className="page-header">
      {backTo && (
        <button
          type="button"
          className="icon-btn"
          aria-label="Back"
          onClick={() => goBack(backTo)}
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
