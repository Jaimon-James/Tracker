import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { useGoalForDate } from '../../db/goals';
import { formatLongDate, todayISO } from '../../lib/dates';
import { planInfo } from '../../lib/goalPlans';
import { GoalReviewBanner } from '../goals/GoalReviewBanner';
import { kcalText, proteinPerKgText } from '../goals/goalText';

/** Settings → Goal: the current plan and its daily goals, or a way to choose one. */
export function GoalSection() {
  const { goal, loaded } = useGoalForDate(todayISO());
  if (!loaded) return <div className="card" aria-busy="true" />;

  if (!goal) {
    return (
      <div className="card">
        <p className="muted">
          No goal yet. Choose a plan, from a cut to a bulk, to get daily calorie and protein
          goals worked out from your profile.
        </p>
        <Link to="/goals" className="btn btn-primary">
          <Icon name="flame" size={18} />
          Choose a plan
        </Link>
      </div>
    );
  }

  return (
    <>
      <GoalReviewBanner />
      <div className="card">
        <dl className="details">
          <div>
            <dt>Plan</dt>
            <dd>{planInfo(goal.planId).label}</dd>
          </div>
          <div>
            <dt>Calories</dt>
            <dd>{kcalText(goal.calorieGoal)} a day</dd>
          </div>
          <div>
            <dt>Protein</dt>
            <dd>
              {goal.proteinGoalG} g a day ({proteinPerKgText(goal.proteinPerKg)})
            </dd>
          </div>
          <div>
            <dt>Since</dt>
            <dd>{formatLongDate(goal.startDate)}</dd>
          </div>
        </dl>
        <div className="button-row">
          <Link to="/goals" className="btn">
            <Icon name="edit" size={18} />
            Change plan
          </Link>
        </div>
      </div>
    </>
  );
}
