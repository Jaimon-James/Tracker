import type { WeightUnit } from '../../db/types';
import { formatDecimal, formatWeight } from '../../lib/units';
import { formatClock, formatVolume } from '../../lib/workout';
import type { PersonalRecord } from '../../lib/workoutInsights';

/** A record's value in the display unit: "100 kg × 5", "117.5 kg", "4,320 kg", "15 reps", "2:30", "5.2 km". */
export function recordValueText(record: Pick<PersonalRecord, 'kind' | 'value' | 'set'>, unit: WeightUnit, locale?: string): string {
  switch (record.kind) {
    case 'heaviest':
      return record.set
        ? `${formatWeight(record.value, unit, locale)} × ${record.set.reps}`
        : formatWeight(record.value, unit, locale);
    case 'e1rm':
      return formatWeight(record.value, unit, locale);
    case 'volume':
      return formatVolume(record.value, unit, locale);
    case 'reps':
    case 'session_reps':
      return `${record.value} ${record.value === 1 ? 'rep' : 'reps'}`;
    case 'duration':
      return formatClock(record.value);
    case 'distance':
      return `${formatDecimal(record.value, locale)} km`;
  }
}
