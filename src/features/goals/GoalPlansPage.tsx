import { useAppData } from '../../app/appData';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { useGoalForDate } from '../../db/goals';
import { todayISO } from '../../lib/dates';
import { formatDecimal, formatWeight } from '../../lib/units';
import { ACTIVITY_MULTIPLIERS, calculateGoal, PLANS } from '../../lib/goalPlans';
import { activityLabel } from '../profile/profileOptions';
import { GoalReviewBanner } from './GoalReviewBanner';
import { BMR_FORMULA_LABELS, kcalText, weeklyChangeText } from './goalText';

/** Goal plans: your energy use, and the six plans with what each would mean for you. */
export function GoalPlansPage() {
  const { profile, settings } = useAppData();
  const { goal } = useGoalForDate(todayISO());
  const base = calculateGoal(profile, 'maintenance');

  return (
    <>
      <PageHeader title="Goal plan" subtitle="Pick a plan to see what it means for you" backTo="/settings" />
      <GoalReviewBanner />

      <section className="card" aria-labelledby="energy-title">
        <h2 className="card-title" id="energy-title">
          Your daily energy use
        </h2>
        <dl className="details">
          <div>
            <dt>At rest (BMR)</dt>
            <dd>{kcalText(base.bmrKcal)}</dd>
          </div>
          <div>
            <dt>With your activity (TDEE)</dt>
            <dd>{kcalText(base.tdeeKcal)}</dd>
          </div>
        </dl>
        <p className="muted small">
          BMR by {BMR_FORMULA_LABELS[base.bmrFormula]}, for {profile.age} years, {formatDecimal(profile.heightCm)} cm
          and {formatWeight(profile.weightKg, settings.weightUnit)}. TDEE is BMR ×{' '}
          {ACTIVITY_MULTIPLIERS[profile.activityLevel ?? 'sedentary']} for{' '}
          {profile.activityLevel ? `“${activityLabel(profile.activityLevel)}”` : 'no activity level'}.
        </p>
        {base.activityAssumed && (
          <p className="notice notice-warning">
            <Icon name="alert" size={18} />
            <span>
              Your activity level isn't set, so “Sedentary” is used.{' '}
              <Link to="/settings/profile">Set it in your profile</Link> for a better estimate.
            </span>
          </p>
        )}
      </section>

      <h2 className="section-title">Plans</h2>
      <ul className="list card" aria-label="Plans">
        {PLANS.map((plan) => {
          const result = calculateGoal(profile, plan.id);
          const current = goal?.planId === plan.id;
          return (
            <li key={plan.id}>
              <Link to={`/goals/${plan.id}`} className="list-row">
                <span className="list-row-main">
                  <span className="list-row-title">
                    {plan.label}
                    {current && <span className="tag">Current</span>}
                  </span>
                  <span className="list-row-sub">{plan.summary}</span>
                  <span className="list-row-sub">
                    {kcalText(result.calorieGoal)} a day · {weeklyChangeText(result.weeklyChangeKg, settings.weightUnit)}
                  </span>
                </span>
                {(result.warnings.belowBmr || result.warnings.fastLoss) && (
                  <Icon name="alert" size={18} className="plan-warning-icon" label="Has a warning" />
                )}
                <Icon name="chevronRight" size={18} className="list-row-chevron" />
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="muted small">General guidance, not medical advice.</p>
    </>
  );
}
