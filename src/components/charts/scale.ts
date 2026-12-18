/*
 * Small helpers for the SVG charts: "nice" axis ticks, bar shapes and keyboard steps.
 */

/** Categorical colour slots, in fixed order (see the chart colours in global.css). */
export type SeriesSlot = 1 | 2 | 3;

/** Space around the plot. Charts meant to line up one above the other share these. */
export const PLOT_PADDING = { top: 18, right: 10, bottom: 24, left: 44 } as const;

const NICE_STEPS = [1, 2, 2.5, 5, 10];

/** A round step (1, 2, 2.5 or 5 × a power of ten) that splits `span` into about `count` parts. */
export function niceStep(span: number, count: number): number {
  if (!(span > 0) || count < 1) return 1;
  const raw = span / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = NICE_STEPS.find((candidate) => candidate * magnitude >= raw - 1e-9) ?? 10;
  return step * magnitude;
}

export interface Axis {
  min: number;
  max: number;
  ticks: number[];
}

/**
 * Axis from zero to a round number at or above `max`, e.g. 2,340 → 0, 1,000, 2,000, 3,000.
 * Bars and columns always start at zero.
 */
export function zeroAxis(max: number, count = 4): Axis {
  const top = max > 0 ? max : 1;
  const step = niceStep(top, count);
  const end = Math.ceil(top / step - 1e-9) * step;
  return { min: 0, max: end, ticks: ticksBetween(0, end, step) };
}

/**
 * Axis around the data, for lines such as body weight: 78.2 to 81.6 → 78, 79, …, 82.
 * A flat series gets one step of room either side.
 */
export function rangeAxis(min: number, max: number, count = 4): Axis {
  if (min === max) {
    const step = niceStep(Math.abs(min) || 1, count * 4);
    return rangeAxis(min - step, max + step, count);
  }
  const step = niceStep(max - min, count);
  const start = Math.floor(min / step + 1e-9) * step;
  const end = Math.ceil(max / step - 1e-9) * step;
  return { min: start, max: end, ticks: ticksBetween(start, end, step) };
}

function ticksBetween(start: number, end: number, step: number): number[] {
  const ticks: number[] = [];
  const decimals = Math.max(0, -Math.floor(Math.log10(step)) + 1);
  for (let value = start; value <= end + step / 1000; value += step) {
    ticks.push(Number(value.toFixed(decimals)));
  }
  return ticks;
}

/**
 * A column whose data end (the top) has rounded corners while its base on the axis
 * stays square. `radius` shrinks for thin or short columns.
 */
export function columnPath(x: number, y: number, width: number, height: number, radius = 4): string {
  if (height <= 0 || width <= 0) return '';
  const r = Math.min(radius, width / 2, height);
  const bottom = y + height;
  return [
    `M${x},${bottom}`,
    `V${y + r}`,
    `Q${x},${y} ${x + r},${y}`,
    `H${x + width - r}`,
    `Q${x + width},${y} ${x + width},${y + r}`,
    `V${bottom}`,
    'Z',
  ].join('');
}

/** Every how many labels to print so they don't run into each other. */
export function labelStep(count: number, width: number, minLabelWidth: number): number {
  if (count <= 0 || width <= 0) return 1;
  return Math.max(1, Math.ceil((count * minLabelWidth) / width));
}

/** Moves a keyboard selection with the arrow, Home and End keys. Returns null for other keys. */
export function stepIndex(key: string, current: number | null, count: number): number | null {
  if (count === 0) return null;
  const from = current ?? count - 1;
  switch (key) {
    case 'ArrowLeft':
    case 'ArrowDown':
      return Math.max(0, from - 1);
    case 'ArrowRight':
    case 'ArrowUp':
      return Math.min(count - 1, from + 1);
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}
