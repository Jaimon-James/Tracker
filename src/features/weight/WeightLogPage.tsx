import { useAppData } from '../../app/appData';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { useBodyWeights } from '../../db/bodyWeights';
import type { BodyWeightEntry, WeightUnit } from '../../db/types';
import { describeDay, formatLongDate, formatShortDate } from '../../lib/dates';
import { formatWeight, formatWeightChange } from '../../lib/units';
import { describeTarget } from './weightText';

/** The body-weight log: a summary and every entry, newest first. */
export function WeightLogPage() {
  const { profile, settings } = useAppData();
  const unit = settings.weightUnit;
  const entries = useBodyWeights();

  if (entries === undefined) return <PageHeader title="Body weight" backTo="/today" />;

  if (entries.length === 0) {
    return (
      <>
        <PageHeader title="Body weight" backTo="/today" />
        <EmptyState
          icon="scale"
          title="No weights logged yet"
          action={
            <Link to="/weight/new" className="btn btn-primary">
              <Icon name="plus" size={18} />
              Log your weight
            </Link>
          }
        >
          Weigh yourself at the same time of day, for example in the morning before breakfast,
          to see a fair trend.
        </EmptyState>
      </>
    );
  }

  const latest = entries[0];
  const first = entries[entries.length - 1];

  return (
    <>
      <PageHeader
        title="Body weight"
        backTo="/today"
        actions={
          <Link to="/weight/new" className="btn btn-primary btn-sm">
            <Icon name="plus" size={18} />
            Log
          </Link>
        }
      />

      <section className="card" aria-label="Summary">
        <div className="stats">
          <div className="stat">
            <p className="stat-label">Current</p>
            <p className="stat-value">{formatWeight(latest.weightKg, unit)}</p>
            <p className="stat-note">Logged {describeDay(latest.date)}</p>
          </div>
          {first !== latest && (
            <div className="stat">
              <p className="stat-label">Change</p>
              <p className="stat-value">{formatWeightChange(latest.weightKg - first.weightKg, unit)}</p>
              <p className="stat-note">Since {formatShortDate(first.date)}</p>
            </div>
          )}
        </div>
        {profile.targetWeightKg !== undefined && (
          <p className="target-line">
            <Icon name="target" size={18} />
            {describeTarget(latest.weightKg, profile.targetWeightKg, unit)}
          </p>
        )}
      </section>

      <h2 className="section-title">History</h2>
      <ul className="list card" aria-label="Logged weights">
        {entries.map((entry, index) => (
          <WeightRow key={entry.id} entry={entry} previous={entries[index + 1]} unit={unit} />
        ))}
      </ul>
    </>
  );
}

function WeightRow({
  entry,
  previous,
  unit,
}: {
  entry: BodyWeightEntry;
  previous?: BodyWeightEntry;
  unit: WeightUnit;
}) {
  return (
    <li>
      <Link to={`/weight/${entry.id}`} className="list-row">
        <span className="list-row-main">
          <span className="list-row-title">{formatWeight(entry.weightKg, unit)}</span>
          <span className="list-row-sub">
            {formatLongDate(entry.date)}
            {entry.note && ` · ${entry.note}`}
          </span>
        </span>
        {previous && (
          <span className="list-row-meta">
            <span className="visually-hidden">Change from the entry before: </span>
            {formatWeightChange(entry.weightKg - previous.weightKg, unit)}
          </span>
        )}
        <Icon name="chevronRight" size={18} className="list-row-chevron" />
      </Link>
    </li>
  );
}
