import { useState } from 'react';
import { useAppData } from '../../app/appData';
import { navigate, useRoute } from '../../app/router';
import { useConfirm } from '../../components/confirm';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { ProgressRing } from '../../components/ProgressRing';
import { SwipeRow } from '../../components/SwipeRow';
import { deleteFoodEntry, useDayLog } from '../../db/foodLog';
import { useGoalForDate } from '../../db/goals';
import type { FoodLogEntry, GoalPlan, ISODate, MealType, Nutrients } from '../../db/types';
import { addDays, formatLongDate, isISODate, todayISO } from '../../lib/dates';
import { MEALS, mealLabel, portionText, remainingText, sumNutrients } from '../../lib/portion';
import { formatDecimal } from '../../lib/units';
import { GoalReviewBanner } from '../goals/GoalReviewBanner';
import { BodyWeightCard } from '../weight/BodyWeightCard';
import { dayFromQuery, dayPath, dayTitle, logPath } from './day';

/** Meals always shown; pre- and post-workout appear once something is logged in them. */
const MAIN_MEALS: readonly MealType[] = ['breakfast', 'lunch', 'snack', 'dinner'];

const kcalText = (value: number) => new Intl.NumberFormat().format(Math.round(value));
const gramsText = (value: number) => `${formatDecimal(value)} g`;

/** The food diary for a day (today unless ?date= says otherwise), with totals and goals. */
export function TodayPage() {
  const { query } = useRoute();
  const today = todayISO();
  const date = dayFromQuery(query.get('date'), today);
  // Keyed by day: switching days starts fresh instead of briefly showing the previous
  // day's entries and goal while the new ones load.
  return <DayView key={date} date={date} today={today} />;
}

function DayView({ date, today }: { date: ISODate; today: ISODate }) {
  const { profile } = useAppData();
  const entries = useDayLog(date);
  const { goal, loaded: goalLoaded } = useGoalForDate(date);
  const [openEntry, setOpenEntry] = useState<number | null>(null);

  const longDate = formatLongDate(date);
  const subtitle = date === today && profile.name ? `Hi ${profile.name} · ${longDate}` : longDate;

  return (
    <>
      <PageHeader title={dayTitle(date, today)} subtitle={subtitle} />
      <DayNav date={date} today={today} />

      {date === today && <GoalReviewBanner />}
      {entries !== undefined && goalLoaded && <DaySummary totals={sumNutrients(entries)} goal={goal} />}

      <Link to={logPath(date, today)} className="btn btn-primary btn-block btn-lg log-food-button">
        <Icon name="plus" size={20} />
        Log food
      </Link>

      {entries !== undefined && (
        <MealList
          entries={entries}
          date={date}
          today={today}
          openEntry={openEntry}
          onOpenEntry={setOpenEntry}
        />
      )}

      {date === today && <BodyWeightCard />}

      {!goal && goalLoaded && date === today && (
        <section className="card" aria-labelledby="set-goal-title">
          <h2 className="card-title" id="set-goal-title">
            <Icon name="flame" />
            Set a daily goal
          </h2>
          <p className="muted">
            Choose a plan (cut, maintenance or bulk) to see calories and protein against a goal,
            with what is left for the day.
          </p>
          <Link to="/goals" className="btn btn-primary">
            Choose a plan
          </Link>
        </section>
      )}
    </>
  );
}

/** Previous day · date picker · next day. Moving between days replaces the history entry. */
function DayNav({ date, today }: { date: ISODate; today: ISODate }) {
  const go = (day: ISODate) => navigate(dayPath(day, today), { replace: true });
  return (
    <nav className="day-nav" aria-label="Choose a day">
      <button type="button" className="icon-btn" aria-label="Previous day" onClick={() => go(addDays(date, -1))}>
        <Icon name="chevronLeft" size={22} />
      </button>
      <label className="day-picker">
        <Icon name="calendar" size={18} />
        <span className="visually-hidden">Day</span>
        <input
          type="date"
          value={date}
          max={today}
          onChange={(event) => {
            const value = event.target.value;
            if (isISODate(value) && value <= today) go(value);
          }}
        />
      </label>
      <button
        type="button"
        className="icon-btn"
        aria-label="Next day"
        disabled={date >= today}
        onClick={() => go(addDays(date, 1))}
      >
        <Icon name="chevronRight" size={22} />
      </button>
      {date !== today && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => go(today)}>
          Back to today
        </button>
      )}
    </nav>
  );
}

/** Calories and protein against the day's goal (rings), or plain totals before a goal is set. */
function DaySummary({ totals, goal }: { totals: Nutrients; goal: GoalPlan | undefined }) {
  const others = [
    totals.carbsG !== undefined && `Carbs ${gramsText(totals.carbsG)}`,
    totals.fatG !== undefined && `Fat ${gramsText(totals.fatG)}`,
    totals.fibreG !== undefined && `Fibre ${gramsText(totals.fibreG)}`,
    totals.sugarsG !== undefined && `Sugars ${gramsText(totals.sugarsG)}`,
  ].filter(Boolean);

  return (
    <section className="card day-summary" aria-label="Day totals">
      {goal ? (
        <div className="rings">
          <figure className="ring-figure">
            <ProgressRing
              value={totals.kcal}
              goal={goal.calorieGoal}
              centre={kcalText(totals.kcal)}
              unit={`of ${kcalText(goal.calorieGoal)} kcal`}
              label={`Calories: ${kcalText(totals.kcal)} of ${kcalText(goal.calorieGoal)} kcal`}
            />
            <figcaption>
              <span className="ring-title">Calories</span>
              <span className="muted small">{remainingText(totals.kcal, goal.calorieGoal, 'kcal')}</span>
            </figcaption>
          </figure>
          <figure className="ring-figure">
            <ProgressRing
              value={totals.proteinG}
              goal={goal.proteinGoalG}
              centre={formatDecimal(Math.round(totals.proteinG))}
              unit={`of ${Math.round(goal.proteinGoalG)} g`}
              label={`Protein: ${Math.round(totals.proteinG)} of ${Math.round(goal.proteinGoalG)} g`}
            />
            <figcaption>
              <span className="ring-title">Protein</span>
              <span className="muted small">{remainingText(totals.proteinG, goal.proteinGoalG, 'g')}</span>
            </figcaption>
          </figure>
        </div>
      ) : (
        <div className="stats">
          <div className="stat">
            <p className="stat-label">Calories</p>
            <p className="stat-value">{kcalText(totals.kcal)} kcal</p>
          </div>
          <div className="stat">
            <p className="stat-label">Protein</p>
            <p className="stat-value">{gramsText(Math.round(totals.proteinG * 10) / 10)}</p>
          </div>
        </div>
      )}
      {others.length > 0 && <p className="macro-line">{others.join(' · ')}</p>}
      {!goal && <p className="muted small summary-note">No daily goal for this day.</p>}
    </section>
  );
}

interface MealListProps {
  entries: FoodLogEntry[];
  date: ISODate;
  today: ISODate;
  openEntry: number | null;
  onOpenEntry: (id: number | null) => void;
}

/** Entries grouped by meal. Swipe a row left for Edit and Delete, or tap it to edit. */
function MealList({ entries, date, today, openEntry, onOpenEntry }: MealListProps) {
  const confirm = useConfirm();

  const remove = async (entry: FoodLogEntry) => {
    const confirmed = await confirm({
      title: 'Delete this entry?',
      message: `${entry.productName} (${portionText(entry.quantity, entry.unit, entry.servingLabel)}) will be removed from ${mealLabel(entry.meal).toLowerCase()}.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (confirmed && entry.id !== undefined) await deleteFoodEntry(entry.id);
  };

  return (
    <div className="meals">
      {MEALS.filter(
        (meal) => MAIN_MEALS.includes(meal.value) || entries.some((entry) => entry.meal === meal.value),
      ).map((meal) => {
        const items = entries.filter((entry) => entry.meal === meal.value);
        const totals = sumNutrients(items);
        const headingId = `meal-${meal.value}`;
        return (
          <section key={meal.value} className="meal" aria-labelledby={headingId}>
            <div className="meal-head">
              <h2 className="meal-title" id={headingId}>
                {meal.label}
              </h2>
              {items.length > 0 && (
                <span className="meal-totals">
                  {kcalText(totals.kcal)} kcal · {gramsText(Math.round(totals.proteinG))} protein
                </span>
              )}
              <Link
                to={logPath(date, today, { meal: meal.value })}
                className="icon-btn meal-add"
                aria-label={`Log food for ${meal.label.toLowerCase()}`}
              >
                <Icon name="plus" size={20} />
              </Link>
            </div>
            {items.length > 0 && (
              <ul className="list card">
                {items.map((entry) => (
                  <li key={entry.id}>
                    <SwipeRow
                      open={openEntry === entry.id}
                      onOpenChange={(open) => onOpenEntry(open ? (entry.id ?? null) : null)}
                      actions={[
                        { label: 'Edit', icon: 'edit', onSelect: () => navigate(`/food/${entry.id}`) },
                        { label: 'Delete', icon: 'trash', tone: 'danger', onSelect: () => void remove(entry) },
                      ]}
                    >
                      <Link to={`/food/${entry.id}`} className="list-row food-row">
                        <span className="list-row-main">
                          <span className="list-row-title">{entry.productName}</span>
                          <span className="list-row-sub">
                            {[portionText(entry.quantity, entry.unit, entry.servingLabel), entry.brand]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        </span>
                        <span className="food-row-numbers">
                          <span className="food-row-kcal">{kcalText(entry.kcal)} kcal</span>
                          <span className="list-row-sub">{gramsText(Math.round(entry.proteinG * 10) / 10)} protein</span>
                        </span>
                      </Link>
                    </SwipeRow>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
