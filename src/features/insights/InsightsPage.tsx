import { navigate, useRoute } from '../../app/router';
import { PageHeader } from '../../components/PageHeader';
import { Segmented } from '../../components/Segmented';
import { todayISO } from '../../lib/dates';
import { insightsFromQuery, insightsPath, type InsightsState, type InsightsTab } from './insightsRoute';
import { NutritionInsights } from './NutritionInsights';
import { WorkoutInsights } from './WorkoutInsights';

const TABS = [
  { value: 'nutrition', label: 'Nutrition' },
  { value: 'workouts', label: 'Workouts' },
] as const;

/** Trends in food and training. What is shown lives in the URL (see insightsRoute.ts). */
export function InsightsPage() {
  const { query } = useRoute();
  const today = todayISO();
  const state = insightsFromQuery(query, today);
  // Moving between periods and tabs replaces the history entry, like the day arrows on Today.
  const show = (next: InsightsState) => navigate(insightsPath(next, today), { replace: true });

  return (
    <>
      <PageHeader title="Insights" />
      <span id="insights-tab-label" className="visually-hidden">
        Insights for
      </span>
      <Segmented
        value={state.tab}
        options={TABS}
        labelledBy="insights-tab-label"
        onChange={(tab: InsightsTab) => show({ ...state, tab })}
      />
      <div className="insights-body">
        {state.tab === 'nutrition' ? (
          <NutritionInsights state={state} today={today} onChange={show} />
        ) : (
          <WorkoutInsights month={state.month} today={today} onMonth={(month) => show({ ...state, month })} />
        )}
      </div>
    </>
  );
}
