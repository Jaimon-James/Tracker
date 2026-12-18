import { useState } from 'react';
import { useAppData } from '../../app/appData';
import { navigate } from '../../app/router';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { applyGoalPlan, useGoalForDate } from '../../db/goals';
import type { GoalPlan, PlanId } from '../../db/types';
import { todayISO } from '../../lib/dates';
import {
  calculateGoal,
  PLANS,
  PROTEIN_PER_KG_MAX,
  PROTEIN_PER_KG_MIN,
} from '../../lib/goalPlans';
import { formatWeight } from '../../lib/units';
import { kcalChangeText, kcalText, proteinPerKgText, weeklyChangeText } from './goalText';

/** One plan: what it is, who it suits, the numbers for you, warnings, and "Use this plan". */
export function GoalPlanPage({ planId }: { planId: string }) {
  const plan = PLANS.find((candidate) => candidate.id === planId);
  // The current plan must be known first: it sets the starting protein amount.
  const { goal, loaded } = useGoalForDate(todayISO());
  if (plan && !loaded) return <PageHeader title={plan.label} backTo="/goals" />;
  if (!plan) {
    return (
      <>
        <PageHeader title="Goal plan" backTo="/goals" />
        <EmptyState
          icon="alert"
          title="Plan not found"
          action={
            <Link to="/goals" className="btn btn-primary" replace>
              See the plans
            </Link>
          }
        />
      </>
    );
  }
  return <PlanDetails key={plan.id} planId={plan.id} goal={goal} />;
}

function PlanDetails({ planId, goal }: { planId: PlanId; goal: GoalPlan | undefined }) {
  const { profile, settings } = useAppData();
  const isCurrent = goal?.planId === planId;
  const [proteinPerKg, setProteinPerKg] = useState<number | undefined>(
    isCurrent ? goal?.proteinPerKg : undefined,
  );
  const [acknowledged, setAcknowledged] = useState(false);
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed'>('idle');

  const result = calculateGoal(profile, planId, proteinPerKg);
  const { plan, warnings } = result;
  const unchanged =
    isCurrent && goal?.calorieGoal === result.calorieGoal && goal.proteinGoalG === result.proteinGoalG;
  const blocked = warnings.belowBmr && !acknowledged;

  const apply = async () => {
    if (blocked || status === 'saving') return;
    setStatus('saving');
    try {
      await applyGoalPlan(result);
      navigate('/today', { replace: true });
    } catch (error) {
      console.error('Could not save the goal plan', error);
      setStatus('failed');
    }
  };

  return (
    <>
      <PageHeader title={plan.label} subtitle={plan.summary} backTo="/goals" />

      <section className="card plan-explainer" aria-label="About this plan">
        <h2 className="card-title">What it is</h2>
        <p>{plan.whatItIs}</p>
        <h2 className="card-title">Who it suits</h2>
        <p>{plan.whoItSuits}</p>
        <h2 className="card-title">What to expect</h2>
        <p>
          <strong>{weeklyChangeText(result.weeklyChangeKg, settings.weightUnit)}</strong> at your current
          numbers. {plan.expect}
        </p>
      </section>

      <section className="card" aria-labelledby="plan-goals-title">
        <h2 className="card-title" id="plan-goals-title">
          Your daily goals
        </h2>
        <dl className="details">
          <div>
            <dt>Energy you use (TDEE)</dt>
            <dd>{kcalText(result.tdeeKcal)}</dd>
          </div>
          <div>
            <dt>Change</dt>
            <dd>{kcalChangeText(result.calorieGoal - result.tdeeKcal)}</dd>
          </div>
          <div>
            <dt>Calorie goal</dt>
            <dd className="goal-figure">{kcalText(result.calorieGoal)}</dd>
          </div>
          <div>
            <dt>Protein goal</dt>
            <dd className="goal-figure">{result.proteinGoalG} g</dd>
          </div>
        </dl>
        <div className="field protein-field">
          <label className="field-label" htmlFor="protein-per-kg">
            Protein: {proteinPerKgText(result.proteinPerKg)} of body weight
          </label>
          <input
            id="protein-per-kg"
            type="range"
            className="range"
            min={PROTEIN_PER_KG_MIN}
            max={PROTEIN_PER_KG_MAX}
            step={0.1}
            value={result.proteinPerKg}
            onChange={(event) => setProteinPerKg(Number(event.target.value))}
            aria-valuetext={`${proteinPerKgText(result.proteinPerKg)}, ${result.proteinGoalG} g a day`}
          />
          <p className="field-hint">
            {proteinPerKgText(PROTEIN_PER_KG_MIN)} to {proteinPerKgText(PROTEIN_PER_KG_MAX)}, at{' '}
            {formatWeight(result.weightKg, settings.weightUnit)}. Higher amounts help keep muscle on a cut.
          </p>
        </div>
      </section>

      {warnings.belowBmr && (
        <section className="card warning-card" aria-labelledby="below-bmr-title">
          <h2 className="card-title" id="below-bmr-title">
            <Icon name="alert" />
            Below your BMR
          </h2>
          <p>
            {kcalText(result.calorieGoal)} is less than your body uses at complete rest (
            {kcalText(result.bmrKcal)}). Eating this little for long can cost muscle, energy and
            nutrients, and isn't advised without a doctor or dietitian. A smaller deficit is safer.
          </p>
          <label className="check-row">
            <input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} />
            <span>I understand, and want to use this goal anyway</span>
          </label>
        </section>
      )}
      {warnings.fastLoss && (
        <p className="notice notice-warning notice-page">
          <Icon name="alert" size={18} />
          <span>
            This means losing more than 1% of your body weight a week. Faster loss costs more
            muscle and is hard to keep up; consider a smaller deficit.
          </span>
        </p>
      )}

      <p className="muted small disclaimer">
        This is general guidance, not medical advice. If you are pregnant or breastfeeding, have a
        medical condition, or take medication that affects your appetite or weight, ask a doctor
        or dietitian first.
      </p>

      {status === 'failed' && (
        <p className="form-error" role="alert">
          <Icon name="alert" size={18} />
          The plan could not be saved. Please try again.
        </p>
      )}

      <button
        type="button"
        className="btn btn-primary btn-block btn-lg"
        onClick={() => void apply()}
        disabled={blocked || unchanged || status === 'saving'}
      >
        {unchanged ? 'This is your current plan' : isCurrent ? 'Update my goals' : 'Use this plan'}
      </button>
      {blocked && <p className="muted small center">Tick the box above to use this goal.</p>}
    </>
  );
}
