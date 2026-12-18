import { useState } from 'react';
import { useAppData } from '../../app/appData';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { applyGoalPlan, useGoalForDate } from '../../db/goals';
import { updateSettings } from '../../db/settings';
import { todayISO } from '../../lib/dates';
import { calculateGoal, goalReview, reviewKey } from '../../lib/goalPlans';
import { kcalText } from './goalText';

/**
 * Offers new goals when the weight or profile has changed enough since the current
 * plan was set. Nothing changes until the user says so; "Keep current goals" hides
 * this proposal for good.
 */
export function GoalReviewBanner() {
  const { profile, settings } = useAppData();
  const { goal } = useGoalForDate(todayISO());
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed'>('idle');

  const proposal = goal ? goalReview(goal, profile) : null;
  if (!goal || !proposal || settings.dismissedGoalReview === reviewKey(proposal)) return null;

  // A proposal that needs a warning read is reviewed on the plan screen instead.
  const needsReview = proposal.warnings.belowBmr || proposal.warnings.fastLoss;
  // What moved the goals: the weight, the rest of the profile (age, activity…), or both.
  const weightChanged = Math.abs(proposal.weightKg - goal.weightKg) >= 0.1;
  const atOldWeight = calculateGoal({ ...profile, weightKg: goal.weightKg }, goal.planId, goal.proteinPerKg);
  const profileChanged = atOldWeight.calorieGoal !== goal.calorieGoal || atOldWeight.proteinGoalG !== goal.proteinGoalG;
  const cause =
    weightChanged && profileChanged
      ? 'Your weight and profile have changed'
      : weightChanged
        ? 'Your weight has changed'
        : 'Your profile has changed';

  const update = async () => {
    setStatus('saving');
    try {
      await applyGoalPlan(proposal);
      setStatus('idle');
    } catch (error) {
      console.error('Could not update the goals', error);
      setStatus('failed');
    }
  };

  return (
    <section className="card review-card" aria-labelledby="goal-review-title">
      <h2 className="card-title" id="goal-review-title">
        <Icon name="refresh" />
        Update your goals?
      </h2>
      <p>
        {cause} since your{' '}
        {proposal.plan.label.toLowerCase()} goals were set. They would become:
      </p>
      <dl className="details review-changes">
        <div>
          <dt>Calories</dt>
          <dd>
            {kcalText(goal.calorieGoal)} → {kcalText(proposal.calorieGoal)}
          </dd>
        </div>
        <div>
          <dt>Protein</dt>
          <dd>
            {goal.proteinGoalG} g → {proposal.proteinGoalG} g
          </dd>
        </div>
      </dl>
      {status === 'failed' && (
        <p className="form-error" role="alert">
          <Icon name="alert" size={18} />
          The goals could not be updated. Please try again.
        </p>
      )}
      <div className="button-row">
        {needsReview ? (
          <Link to={`/goals/${proposal.plan.id}`} className="btn btn-primary">
            Review the new goals
          </Link>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => void update()} disabled={status === 'saving'}>
            Update goals
          </button>
        )}
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => void updateSettings({ dismissedGoalReview: reviewKey(proposal) })}
        >
          Keep current goals
        </button>
      </div>
    </section>
  );
}
