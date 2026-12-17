import { useEffect, type ReactNode } from 'react';
import { EmptyState } from '../components/EmptyState';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { InsightsPage } from '../features/insights/InsightsPage';
import { ProductsPage } from '../features/products/ProductsPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { TodayPage } from '../features/today/TodayPage';
import { WorkoutPage } from '../features/workout/WorkoutPage';
import { matchPath, navigate, useRoute } from './router';

interface RouteDefinition {
  pattern: string;
  render: (params: Record<string, string>, query: URLSearchParams) => ReactNode;
}

/** Every screen of the app. Patterns may contain parameters such as "/products/:id". */
const ROUTES: readonly RouteDefinition[] = [
  { pattern: '/today', render: () => <TodayPage /> },
  { pattern: '/products', render: () => <ProductsPage /> },
  { pattern: '/workout', render: () => <WorkoutPage /> },
  { pattern: '/insights', render: () => <InsightsPage /> },
  { pattern: '/settings', render: () => <SettingsPage /> },
];

const HOME = '/today';

export function RouteView() {
  const { path, query } = useRoute();

  useEffect(() => {
    if (path === '/') navigate(HOME, { replace: true });
    else window.scrollTo(0, 0);
  }, [path]);

  if (path === '/') return null;

  for (const route of ROUTES) {
    const params = matchPath(route.pattern, path);
    if (params) {
      // Keyed by path so an error on one screen clears when the user moves on.
      return <ErrorBoundary key={path}>{route.render(params, query)}</ErrorBoundary>;
    }
  }

  return (
    <EmptyState
      icon="alert"
      title="Page not found"
      action={
        <a className="btn btn-primary" href={`#${HOME}`}>
          Go to Today
        </a>
      }
    >
      This link doesn't point to a screen in the app.
    </EmptyState>
  );
}
