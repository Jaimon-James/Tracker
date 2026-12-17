import { useAppData } from '../../app/appData';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { useRecentWeights } from '../../db/bodyWeights';
import { describeDay, todayISO } from '../../lib/dates';
import { formatWeight, formatWeightChange } from '../../lib/units';
import { describeTarget } from './weightText';

/** Today screen: current weight, the latest change and a one-tap way to log. */
export function BodyWeightCard() {
  const { profile, settings } = useAppData();
  const unit = settings.weightUnit;
  const recent = useRecentWeights(2);
  const today = todayISO();

  if (recent === undefined) return <section className="card weight-card" aria-busy="true" />;

  const [latest, previous] = recent;
  const currentKg = latest?.weightKg ?? profile.weightKg;
  const todayEntryId = latest?.date === today ? latest.id : undefined;

  return (
    <section className="card weight-card" aria-labelledby="weight-card-title">
      <div className="card-head">
        <h2 className="card-title" id="weight-card-title">
          <Icon name="scale" />
          Body weight
        </h2>
        <Link to="/weight" className="btn btn-ghost btn-sm">
          History
          <Icon name="chevronRight" size={16} />
        </Link>
      </div>

      <p className="stat-value stat-value-lg">{formatWeight(currentKg, unit)}</p>
      <p className="muted small">
        {latest ? `Logged ${describeDay(latest.date, today)}` : 'From your profile'}
        {latest &&
          previous &&
          ` · ${formatWeightChange(latest.weightKg - previous.weightKg, unit)} since ${describeDay(previous.date, today)}`}
      </p>
      {profile.targetWeightKg !== undefined && (
        <p className="target-line">
          <Icon name="target" size={18} />
          {describeTarget(currentKg, profile.targetWeightKg, unit)}
        </p>
      )}

      <div className="button-row">
        {todayEntryId === undefined ? (
          <Link to="/weight/new" className="btn btn-primary">
            <Icon name="plus" size={18} />
            Log today's weight
          </Link>
        ) : (
          <Link to={`/weight/${todayEntryId}`} className="btn">
            <Icon name="edit" size={18} />
            Edit today's weight
          </Link>
        )}
      </div>
    </section>
  );
}
