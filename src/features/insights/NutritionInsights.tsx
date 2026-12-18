import { useAppData } from '../../app/appData';
import { ColumnChart, type ColumnDatum } from '../../components/charts/ColumnChart';
import { ChartTable } from '../../components/charts/ChartParts';
import { LineChart } from '../../components/charts/LineChart';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { Segmented } from '../../components/Segmented';
import { useNutritionRange } from '../../db/insights';
import type { ISODate } from '../../db/types';
import {
  addDays,
  daysInRange,
  formatDateRange,
  formatDayMonth,
  formatMonth,
  formatShortDate,
  monthOf,
  monthStart,
  startOfWeek,
} from '../../lib/dates';
import {
  adherence,
  ADHERENCE_LABELS,
  foodsMissingMacros,
  nutritionByDay,
  summarizePeriod,
  weeklyTrend,
  type DayNutrition,
} from '../../lib/nutritionInsights';
import { formatDecimal, formatWeightChange, fromKg } from '../../lib/units';
import { dayPath, logPath } from '../today/day';
import { dayNumber, daysText, gramsText, kcalNumber, kcalText, weekdayShort } from './format';
import {
  anchorForView,
  periodOf,
  shiftPeriod,
  type InsightsState,
  type NutritionView,
  type Period,
} from './insightsRoute';
import { AdherenceCalendar, MacroSplitCard, TotalsCard } from './NutritionParts';
import { DayPicker, MonthPicker, PeriodNav } from './PeriodNav';

const VIEW_OPTIONS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
] as const;

/** Weeks in the body-weight and calorie trend. */
const TREND_WEEKS = 12;

/** Nutrition: one day, a week or a month, picked with the controls at the top. */
export function NutritionInsights({
  state,
  today,
  onChange,
}: {
  state: InsightsState;
  today: ISODate;
  onChange: (state: InsightsState) => void;
}) {
  const period = periodOf(state.view, state.date, today);
  const goTo = (date: ISODate | undefined) => (date ? () => onChange({ ...state, date }) : undefined);
  const previous = goTo(shiftPeriod(state.view, state.date, -1, today)) ?? (() => {});
  const next = goTo(shiftPeriod(state.view, state.date, 1, today));

  return (
    <>
      <span id="nutrition-view-label" className="visually-hidden">
        Period
      </span>
      <Segmented
        value={state.view}
        options={VIEW_OPTIONS}
        labelledBy="nutrition-view-label"
        onChange={(view: NutritionView) => onChange({ ...state, view, date: anchorForView(view, state, today) })}
      />

      <PeriodNav unit={state.view} onPrevious={previous} onNext={next}>
        {state.view === 'day' && (
          <DayPicker date={period.start} today={today} onChange={(date) => onChange({ ...state, date })} />
        )}
        {state.view === 'week' && <p className="period-label">{formatDateRange(period.start, period.last)}</p>}
        {state.view === 'month' && (
          <MonthPicker
            month={monthOf(period.start)}
            today={today}
            onChange={(month) => onChange({ ...state, date: monthStart(month) })}
          />
        )}
      </PeriodNav>

      {state.view === 'day' ? (
        <DayInsights key={period.start} date={period.start} today={today} />
      ) : (
        <PeriodInsights key={`${state.view}-${period.start}`} view={state.view} period={period} today={today} />
      )}
    </>
  );
}

/* --------------------------------------------------------------------- Day */

function DayInsights({ date, today }: { date: ISODate; today: ISODate }) {
  const data = useNutritionRange(date, date);
  if (!data) return <div className="insights-loading" />;

  const [day] = nutritionByDay(data.entries, [date], data.plans);
  if (day.foods === 0) {
    return (
      <EmptyState
        icon="utensils"
        title="Nothing logged on this day"
        action={
          <Link to={logPath(date, today)} className="btn btn-primary">
            <Icon name="plus" size={18} />
            Log food
          </Link>
        }
      >
        Food you log shows up here with its totals and macro split.
      </EmptyState>
    );
  }

  return (
    <>
      <TotalsCard day={day} level={adherence(day)} />
      <MacroSplitCard totals={day.totals} missing={foodsMissingMacros(data.entries)} />
      <Link to={dayPath(date, today)} className="btn btn-block">
        <Icon name="utensils" size={18} />
        Open the food diary for this day
      </Link>
    </>
  );
}

/* ------------------------------------------------------- Week and month */

function PeriodInsights({ view, period, today }: { view: Exclude<NutritionView, 'day'>; period: Period; today: ISODate }) {
  const firstTrendWeek = addDays(startOfWeek(period.end), -7 * (TREND_WEEKS - 1));
  const loadFrom = firstTrendWeek < period.start ? firstTrendWeek : period.start;
  const data = useNutritionRange(loadFrom, period.end);
  if (!data) return <div className="insights-loading" />;

  const entries = data.entries.filter((entry) => entry.date >= period.start);
  const days = nutritionByDay(entries, daysInRange(period.start, period.end), data.plans);
  const summary = summarizePeriod(days);
  const levels = new Map(days.map((day) => [day.date, adherence(day)]));
  const name = view === 'week' ? 'week' : formatMonth(monthOf(period.start));

  return (
    <>
      <section className="card" aria-labelledby="period-summary-title">
        <h2 className="card-title" id="period-summary-title">
          {view === 'week' ? 'This week at a glance' : `${name} at a glance`}
        </h2>
        {summary.loggedDays === 0 ? (
          <p className="muted small">
            Nothing logged in this {view === 'week' ? 'week' : 'month'} yet.{' '}
            {period.end === today && <Link to="/log">Log food</Link>}
          </p>
        ) : (
          <div className="stats">
            <SummaryStat
              label="Average calories"
              value={summary.avgKcal !== undefined ? kcalText(summary.avgKcal) : '–'}
              note={summary.avgCalorieGoal !== undefined ? `a day · goal ${kcalText(summary.avgCalorieGoal)}` : 'a day'}
            />
            <SummaryStat
              label="Average protein"
              value={summary.avgProteinG !== undefined ? gramsText(summary.avgProteinG) : '–'}
              note={summary.avgProteinGoalG !== undefined ? `a day · goal ${gramsText(summary.avgProteinGoalG)}` : 'a day'}
            />
            <SummaryStat
              label="Days on target"
              value={summary.goalDays > 0 ? `${summary.onTargetDays} of ${summary.goalDays}` : '–'}
              note={summary.goalDays > 0 ? `${daysText(summary.closeDays)} close` : 'No goal set for these days'}
            />
            <SummaryStat label="Days logged" value={`${summary.loggedDays} of ${summary.days}`} note="Averages count these days" />
          </div>
        )}
      </section>

      {summary.highest && summary.lowest && summary.loggedDays > 1 && (
        <section aria-labelledby="extremes-title">
          <h2 className="section-title" id="extremes-title">
            Highest and lowest days
          </h2>
          <ul className="list card">
            <ExtremeRow label="Highest" day={summary.highest} today={today} />
            <ExtremeRow label="Lowest" day={summary.lowest} today={today} />
          </ul>
        </section>
      )}

      <section className="card" aria-labelledby="adherence-title">
        <h2 className="card-title" id="adherence-title">
          Goal adherence
        </h2>
        <AdherenceCalendar days={days} start={period.start} last={period.last} today={today} levels={levels} />
      </section>

      <DailyCharts view={view} period={period} days={days} today={today} />

      <WeightAndCalories
        entries={data.entries}
        weights={data.weights}
        firstWeek={firstTrendWeek}
        lastDay={period.end}
      />
    </>
  );
}

function SummaryStat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="stat">
      <p className="stat-label">{label}</p>
      <p className="stat-value">{value}</p>
      <p className="stat-note">{note}</p>
    </div>
  );
}

function ExtremeRow({ label, day, today }: { label: string; day: DayNutrition; today: ISODate }) {
  return (
    <li>
      <Link to={dayPath(day.date, today)} className="list-row">
        <span className="list-row-main">
          <span className="list-row-title">
            {label}: {formatShortDate(day.date, today)}
          </span>
          <span className="list-row-sub">
            {gramsText(day.totals.proteinG)} protein · {ADHERENCE_LABELS[adherence(day)]}
          </span>
        </span>
        <span className="list-row-meta">{kcalText(day.totals.kcal)}</span>
        <Icon name="chevronRight" className="list-row-chevron" />
      </Link>
    </li>
  );
}

/** Calories and protein for each day of the period, with the goal as a dashed line. */
function DailyCharts({
  view,
  period,
  days,
  today,
}: {
  view: 'week' | 'month';
  period: Period;
  days: readonly DayNutrition[];
  today: ISODate;
}) {
  const byDate = new Map(days.map((day) => [day.date, day]));
  const allDays = daysInRange(period.start, period.last);
  const column = (date: ISODate, pick: (day: DayNutrition) => { value: number; goal?: number }): ColumnDatum => {
    const day = byDate.get(date);
    const label = view === 'week' ? weekdayShort(date) : dayNumber(date);
    const title = formatShortDate(date, today);
    if (!day) return { key: date, label, title, note: 'Still to come' };
    const { value, goal } = pick(day);
    return {
      key: date,
      label,
      title,
      ...(day.foods > 0 ? { value } : {}),
      ...(goal !== undefined ? { reference: goal } : {}),
      ...(day.foods > 0 ? { note: ADHERENCE_LABELS[adherence(day)] } : {}),
    };
  };
  const calories = allDays.map((date) => column(date, (day) => ({ value: day.totals.kcal, goal: day.goal?.calorieGoal })));
  const protein = allDays.map((date) => column(date, (day) => ({ value: day.totals.proteinG, goal: day.goal?.proteinGoalG })));

  return (
    <section className="card" aria-labelledby="daily-title">
      <h2 className="card-title" id="daily-title">
        Day by day
      </h2>
      <h3 className="chart-title">Calories</h3>
      <ColumnChart
        data={calories}
        label={`Calories for each day, ${formatDateRange(period.start, period.last)}`}
        seriesName="Calories"
        formatValue={kcalText}
        formatTick={(value) => kcalNumber(value)}
        emptyText="Nothing logged"
      />
      <h3 className="chart-title">Protein</h3>
      <ColumnChart
        data={protein}
        label={`Protein for each day, ${formatDateRange(period.start, period.last)}`}
        seriesName="Protein"
        formatValue={gramsText}
        formatTick={(value) => kcalNumber(value)}
        emptyText="Nothing logged"
      />
      <ChartTable
        caption="Calories and protein for each day"
        columns={['Day', 'Calories', 'Goal', 'Protein', 'Goal', 'Result']}
        rows={days.map((day) => ({
          key: day.date,
          cells: [
            formatShortDate(day.date, today),
            day.foods > 0 ? kcalNumber(day.totals.kcal) : '–',
            day.goal ? kcalNumber(day.goal.calorieGoal) : '–',
            day.foods > 0 ? gramsText(day.totals.proteinG) : '–',
            day.goal ? gramsText(day.goal.proteinGoalG) : '–',
            ADHERENCE_LABELS[adherence(day)],
          ],
        }))}
      />
    </section>
  );
}

/**
 * Weekly average body weight above weekly average calories, on the same weeks, so the
 * trend can be read against intake without two scales on one chart.
 */
function WeightAndCalories({
  entries,
  weights,
  firstWeek,
  lastDay,
}: {
  entries: Parameters<typeof weeklyTrend>[0];
  weights: Parameters<typeof weeklyTrend>[1];
  firstWeek: ISODate;
  lastDay: ISODate;
}) {
  const { settings } = useAppData();
  const unit = settings.weightUnit;
  const weeks = weeklyTrend(entries, weights, firstWeek, TREND_WEEKS, lastDay);
  const weighed = weeks.filter((week) => week.avgWeightKg !== undefined);
  const logged = weeks.filter((week) => week.avgKcal !== undefined);
  if (weighed.length === 0 && logged.length === 0) return null;

  const weekTitle = (index: number) => {
    const start = weeks[index].weekStart;
    const end = addDays(start, 6);
    return `Week of ${formatDateRange(start, end < lastDay ? end : lastDay)}`;
  };
  const xLabels = weeks.map((week, index) => ({ x: index, label: formatDayMonth(week.weekStart) }));
  const weightText = (value: number) => `${formatDecimal(value)} ${unit}`;
  const change =
    weighed.length > 1 ? (weighed[weighed.length - 1].avgWeightKg ?? 0) - (weighed[0].avgWeightKg ?? 0) : undefined;
  const avgIntake =
    logged.length > 0 ? logged.reduce((total, week) => total + (week.avgKcal ?? 0) * week.loggedDays, 0) /
      logged.reduce((total, week) => total + week.loggedDays, 0) : undefined;

  return (
    <section className="card" aria-labelledby="trend-title">
      <h2 className="card-title" id="trend-title">
        Body weight and calories
      </h2>
      <p className="muted small card-intro">
        Weekly averages for the {TREND_WEEKS} weeks to {formatShortDate(lastDay)}.
        {change !== undefined && ` Weight ${formatWeightChange(change, unit)}`}
        {change !== undefined && avgIntake !== undefined && ` on ${kcalText(avgIntake)} a day.`}
        {change !== undefined && avgIntake === undefined && '.'}
      </p>

      <h3 className="chart-title">Body weight</h3>
      {weighed.length > 0 ? (
        <LineChart
          series={[
            {
              key: 'weight',
              name: 'Body weight',
              slot: 2,
              points: weeks.flatMap((week, index) =>
                week.avgWeightKg === undefined ? [] : [{ x: index, value: fromKg(week.avgWeightKg, unit) }],
              ),
            },
          ]}
          bands={TREND_WEEKS}
          label="Average body weight each week"
          xLabels={xLabels}
          titleFor={weekTitle}
          formatValue={weightText}
          formatTick={(value) => formatDecimal(value)}
          height={150}
        />
      ) : (
        <p className="muted small">
          No weigh-ins in these weeks. <Link to="/weight/new">Log your weight</Link> to see the trend.
        </p>
      )}

      <h3 className="chart-title">Calories, average a day</h3>
      <ColumnChart
        data={weeks.map((week, index) => ({
          key: week.weekStart,
          label: formatDayMonth(week.weekStart),
          title: weekTitle(index),
          ...(week.avgKcal !== undefined ? { value: week.avgKcal } : {}),
          note: week.loggedDays > 0 ? `Over ${daysText(week.loggedDays)} logged` : undefined,
        }))}
        label="Average calories a day, each week"
        seriesName="Calories a day"
        formatValue={kcalText}
        formatTick={(value) => kcalNumber(value)}
        emptyText="Nothing logged"
        minLabelWidth={48}
        height={150}
      />
      <ChartTable
        caption="Weekly average body weight and calories"
        columns={['Week of', 'Body weight', 'Calories a day', 'Days logged']}
        rows={weeks.map((week) => ({
          key: week.weekStart,
          cells: [
            formatDayMonth(week.weekStart),
            week.avgWeightKg !== undefined ? weightText(fromKg(week.avgWeightKg, unit)) : '–',
            week.avgKcal !== undefined ? kcalNumber(week.avgKcal) : '–',
            String(week.loggedDays),
          ],
        }))}
      />
    </section>
  );
}
