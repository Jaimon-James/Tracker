import { useAppData } from '../../app/appData';
import { ComingSoon } from '../../components/ComingSoon';
import { EmptyState } from '../../components/EmptyState';
import { PageHeader } from '../../components/PageHeader';
import { formatLongDate, todayISO } from '../../lib/dates';
import { BodyWeightCard } from '../weight/BodyWeightCard';

export function TodayPage() {
  const { profile } = useAppData();
  const date = formatLongDate(todayISO());

  return (
    <>
      <PageHeader title="Today" subtitle={profile.name ? `Hi ${profile.name} · ${date}` : date} />
      <BodyWeightCard />
      <EmptyState icon="utensils" title="Your food diary will live here">
        Calories and protein against your daily goal, grouped by meal.
      </EmptyState>
      <div className="stack">
        <ComingSoon
          milestone={4}
          title="Food logging"
          items={[
            'Log products in grams, ml or servings, by meal',
            'Calories and protein against your goal, with what is left',
            'Recent and frequent products, and logging for past dates',
          ]}
        />
        <ComingSoon
          milestone={5}
          title="Goal plans"
          items={[
            'BMR and TDEE (Mifflin-St Jeor, or Katch-McArdle with body fat %)',
            'Cut, maintenance and bulk plans with a protein target',
            'Safety warnings for very low calories or fast weight loss',
          ]}
        />
      </div>
    </>
  );
}
