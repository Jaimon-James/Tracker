import { ComingSoon } from '../../components/ComingSoon';
import { EmptyState } from '../../components/EmptyState';
import { PageHeader } from '../../components/PageHeader';

export function InsightsPage() {
  return (
    <>
      <PageHeader title="Insights" />
      <EmptyState icon="chart" title="Nothing to analyse yet">
        Once you log food and workouts, your trends appear here.
      </EmptyState>
      <ComingSoon
        milestone={8}
        title="Nutrition and workout insights"
        items={[
          'Daily, weekly and monthly averages for calories and protein',
          'Days on target, highest and lowest days, and an adherence calendar',
          'Body-weight trend against average calorie intake',
          'Exercise progress, estimated 1RM and personal records',
          'Sessions per month and how often each body part was trained',
        ]}
      />
    </>
  );
}
