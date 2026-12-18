import { useEffect, type ReactNode } from 'react';
import { EmptyState } from '../components/EmptyState';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { ExerciseDetailPage } from '../features/exercises/ExerciseDetailPage';
import { ExerciseEditPage, ExerciseNewPage } from '../features/exercises/ExerciseFormPages';
import { ExerciseLibraryPage } from '../features/exercises/ExerciseLibraryPage';
import { FoodEntryPage } from '../features/food/FoodEntryPage';
import { LogFoodPage } from '../features/food/LogFoodPage';
import { GoalPlanPage } from '../features/goals/GoalPlanPage';
import { GoalPlansPage } from '../features/goals/GoalPlansPage';
import { ExerciseProgressPage } from '../features/insights/ExerciseProgressPage';
import { InsightsPage } from '../features/insights/InsightsPage';
import { ProductAddPage } from '../features/products/ProductAddPage';
import { ProductDetailPage } from '../features/products/ProductDetailPage';
import { ProductEditPage, ProductNewPage } from '../features/products/ProductEditorPages';
import { ProductsPage } from '../features/products/ProductsPage';
import { ProfileEditPage } from '../features/profile/ProfileEditPage';
import { BackupPage } from '../features/settings/BackupPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { TodayPage } from '../features/today/TodayPage';
import { ScanPage } from '../features/scan/ScanPage';
import { WeightEntryPage } from '../features/weight/WeightEntryPage';
import { WeightLogPage } from '../features/weight/WeightLogPage';
import { ExercisePickerPage } from '../features/workout/ExercisePickerPage';
import { FinishWorkoutPage } from '../features/workout/FinishWorkoutPage';
import { NewWorkoutPage } from '../features/workout/NewWorkoutPage';
import { SessionPage } from '../features/workout/SessionPage';
import { WorkoutPage } from '../features/workout/WorkoutPage';
import { matchPath, navigate, useRoute } from './router';

interface RouteDefinition {
  pattern: string;
  render: (params: Record<string, string>, query: URLSearchParams) => ReactNode;
}

/**
 * Every screen of the app, matched in order. Patterns may contain parameters such as
 * "/products/:id"; list fixed paths ("/weight/new") before parameters ("/weight/:id").
 */
const ROUTES: readonly RouteDefinition[] = [
  { pattern: '/today', render: () => <TodayPage /> },
  { pattern: '/log', render: () => <LogFoodPage /> },
  { pattern: '/food/:id', render: ({ id }) => <FoodEntryPage entryId={Number(id)} /> },
  { pattern: '/weight', render: () => <WeightLogPage /> },
  { pattern: '/weight/new', render: () => <WeightEntryPage /> },
  { pattern: '/weight/:id', render: ({ id }) => <WeightEntryPage entryId={Number(id)} /> },
  { pattern: '/products', render: () => <ProductsPage /> },
  { pattern: '/products/add', render: () => <ProductAddPage /> },
  { pattern: '/products/scan', render: () => <ScanPage /> },
  {
    pattern: '/products/new',
    render: (_params, query) => {
      const from = query.get('from');
      return <ProductNewPage copyOf={from ? Number(from) : undefined} />;
    },
  },
  { pattern: '/products/:id', render: ({ id }) => <ProductDetailPage productId={Number(id)} /> },
  { pattern: '/products/:id/edit', render: ({ id }) => <ProductEditPage productId={Number(id)} /> },
  { pattern: '/workout', render: () => <WorkoutPage /> },
  { pattern: '/workout/new', render: () => <NewWorkoutPage /> },
  { pattern: '/workout/:id', render: ({ id }) => <SessionPage sessionId={Number(id)} /> },
  { pattern: '/workout/:id/add', render: ({ id }) => <ExercisePickerPage sessionId={Number(id)} /> },
  { pattern: '/workout/:id/finish', render: ({ id }) => <FinishWorkoutPage sessionId={Number(id)} /> },
  { pattern: '/exercises', render: () => <ExerciseLibraryPage /> },
  { pattern: '/exercises/new', render: () => <ExerciseNewPage /> },
  { pattern: '/exercises/:id', render: ({ id }) => <ExerciseDetailPage exerciseId={id} /> },
  { pattern: '/exercises/:id/edit', render: ({ id }) => <ExerciseEditPage exerciseId={id} /> },
  { pattern: '/insights', render: () => <InsightsPage /> },
  { pattern: '/insights/exercise/:id', render: ({ id }) => <ExerciseProgressPage exerciseId={id} /> },
  { pattern: '/settings', render: () => <SettingsPage /> },
  { pattern: '/goals', render: () => <GoalPlansPage /> },
  { pattern: '/goals/:planId', render: ({ planId }) => <GoalPlanPage planId={planId} /> },
  { pattern: '/settings/profile', render: () => <ProfileEditPage /> },
  { pattern: '/settings/backup', render: () => <BackupPage /> },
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
