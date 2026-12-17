import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Icon } from './Icon';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Lays the message out as a whole page, for errors outside the app layout. */
  fullPage?: boolean;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/** Shows a recoverable error screen instead of a blank page when a screen crashes. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Screen crashed', error, info.componentStack);
  }

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    const message = (
      <div className="card error-card" role="alert">
        <h2 className="card-title">
          <Icon name="alert" /> Something went wrong
        </h2>
        <p className="muted">
          Your saved data is safe. Reload the app; if this keeps happening, note what you did
          and the message below.
        </p>
        <pre className="error-message">{error.message}</pre>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    );
    return this.props.fullPage ? <main className="app-main">{message}</main> : message;
  }
}
