import { useState, type PointerEvent } from 'react';
import { ChartTooltip, type TooltipRow } from './ChartParts';
import { columnPath, labelStep, PLOT_PADDING as PAD, stepIndex, zeroAxis, type SeriesSlot } from './scale';
import { useWidth } from './useWidth';

export interface ColumnDatum {
  key: string;
  /** Text under the column; '' prints none. Labels are thinned out when they would collide. */
  label: string;
  /** Heading of the tooltip, e.g. "Tue, 15 Dec". */
  title: string;
  /** Undefined when there is no data (no column is drawn). */
  value?: number;
  /** A target for this column, e.g. the day's goal, drawn as a dashed reference line. */
  reference?: number;
  /** An extra line in the tooltip. */
  note?: string;
}

interface ColumnChartProps {
  data: readonly ColumnDatum[];
  /** Accessible name of the chart. */
  label: string;
  /** What the columns measure, e.g. "Calories". */
  seriesName: string;
  /** e.g. 1,850 → "1,850 kcal". */
  formatValue: (value: number) => string;
  /** Axis tick text, e.g. "1,850". */
  formatTick: (value: number) => string;
  /** Name of the reference line, e.g. "Goal". */
  referenceName?: string;
  /** Tooltip text for a column without data. */
  emptyText?: string;
  slot?: SeriesSlot;
  height?: number;
  /** Room each axis label needs, so longer labels ("14 Dec") are thinned out sooner. */
  minLabelWidth?: number;
}

/**
 * Columns over time (one per day, week or month), with an optional dashed reference
 * line such as the daily goal. Hover, tap or focus (then the arrow keys) shows the
 * values of a column.
 */
export function ColumnChart({
  data,
  label,
  seriesName,
  formatValue,
  formatTick,
  referenceName = 'Goal',
  emptyText = 'No data',
  slot = 1,
  height = 180,
  minLabelWidth = 30,
}: ColumnChartProps) {
  const [containerRef, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const count = data.length;
  const plotWidth = Math.max(0, width - PAD.left - PAD.right);
  const plotHeight = height - PAD.top - PAD.bottom;
  const slotWidth = count > 0 ? plotWidth / count : 0;
  const barWidth = Math.max(2, Math.min(24, slotWidth * 0.7, slotWidth - 2));

  const peak = Math.max(0, ...data.flatMap((datum) => [datum.value ?? 0, datum.reference ?? 0]));
  const axis = zeroAxis(peak);
  const y = (value: number) => PAD.top + plotHeight * (1 - value / axis.max);
  const centre = (index: number) => PAD.left + (index + 0.5) * slotWidth;
  const baseline = y(0);

  // The reference line steps where the goal changes and breaks where there is none.
  let referencePath = '';
  let lastReference: { value: number; end: number } | undefined;
  for (const [index, datum] of data.entries()) {
    const value = datum.reference;
    const previous = index > 0 ? data[index - 1].reference : undefined;
    if (value === undefined) continue;
    const x0 = PAD.left + index * slotWidth;
    const x1 = x0 + slotWidth;
    if (previous === undefined) referencePath += `M${x0},${y(value)}`;
    else if (previous !== value) referencePath += `V${y(value)}`;
    referencePath += `H${x1}`;
    lastReference = { value, end: x1 };
  }
  // The line ends in its name and number: after the line when it stops short (the rest
  // of the period is still to come), else above its right end.
  const referenceLabel = lastReference ? `${referenceName} ${formatValue(lastReference.value)}` : '';
  const labelAfterLine =
    lastReference !== undefined && PAD.left + plotWidth - lastReference.end >= referenceLabel.length * 6.5 + 8;

  const step = labelStep(count, plotWidth, minLabelWidth);
  const lastWithValue = data.findLastIndex((datum) => datum.value !== undefined);
  const defaultIndex = lastWithValue >= 0 ? lastWithValue : count - 1;

  const indexAt = (event: PointerEvent<SVGSVGElement>) => {
    if (slotWidth <= 0) return null;
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left - PAD.left;
    return Math.min(count - 1, Math.max(0, Math.floor(x / slotWidth)));
  };

  const activeDatum = active !== null ? data[active] : undefined;
  const tooltipRows: TooltipRow[] = [];
  if (activeDatum) {
    tooltipRows.push({
      key: 'value',
      value: activeDatum.value !== undefined ? formatValue(activeDatum.value) : emptyText,
      name: activeDatum.value !== undefined ? seriesName : '',
      mark: slot,
    });
    if (activeDatum.reference !== undefined) {
      tooltipRows.push({ key: 'reference', value: formatValue(activeDatum.reference), name: referenceName, mark: 'reference' });
    }
  }
  const announcement = activeDatum
    ? [activeDatum.title, ...tooltipRows.map((row) => `${row.name} ${row.value}`.trim()), activeDatum.note]
        .filter(Boolean)
        .join(', ')
    : '';

  return (
    <div ref={containerRef} className={`chart series-${slot}`} style={{ height }}>
      {width > 0 && count > 0 && (
        <svg
          width={width}
          height={height}
          tabIndex={0}
          role="group"
          aria-roledescription="chart"
          aria-label={`${label}. Use the arrow keys to read each value.`}
          onPointerDown={(event) => setActive(indexAt(event))}
          onPointerMove={(event) => setActive(indexAt(event))}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse') setActive(null);
          }}
          onFocus={() => setActive((current) => current ?? defaultIndex)}
          onBlur={() => setActive(null)}
          onKeyDown={(event) => {
            const next = stepIndex(event.key, active, count);
            if (next === null) return;
            event.preventDefault();
            setActive(next);
          }}
        >
          <g aria-hidden="true">
            {axis.ticks.map((tick) => (
              <g key={tick}>
                <line
                  className={tick === 0 ? 'chart-baseline' : 'chart-grid'}
                  x1={PAD.left}
                  x2={PAD.left + plotWidth}
                  y1={y(tick)}
                  y2={y(tick)}
                />
                <text className="chart-tick" x={PAD.left - 6} y={y(tick)} textAnchor="end" dominantBaseline="middle">
                  {formatTick(tick)}
                </text>
              </g>
            ))}

            {data.map((datum, index) =>
              datum.value !== undefined && datum.value > 0 ? (
                <path
                  key={datum.key}
                  className={index === active ? 'chart-column is-active' : 'chart-column'}
                  d={columnPath(centre(index) - barWidth / 2, y(datum.value), barWidth, baseline - y(datum.value))}
                />
              ) : null,
            )}

            {referencePath && <path className="chart-reference" d={referencePath} />}
            {lastReference && (
              <text
                className="chart-reference-label"
                x={labelAfterLine ? lastReference.end + 6 : PAD.left + plotWidth}
                y={labelAfterLine ? y(lastReference.value) : y(lastReference.value) - 5}
                textAnchor={labelAfterLine ? 'start' : 'end'}
                dominantBaseline={labelAfterLine ? 'middle' : 'auto'}
              >
                {referenceLabel}
              </text>
            )}

            {data.map((datum, index) =>
              datum.label && index % step === 0 ? (
                <text key={datum.key} className="chart-tick" x={centre(index)} y={height - 6} textAnchor="middle">
                  {datum.label}
                </text>
              ) : null,
            )}

            {active !== null && (
              <rect
                className="chart-focus"
                x={PAD.left + active * slotWidth}
                y={PAD.top}
                width={slotWidth}
                height={plotHeight}
              />
            )}
          </g>
        </svg>
      )}
      {activeDatum && active !== null && (
        <ChartTooltip title={activeDatum.title} rows={tooltipRows} note={activeDatum.note} x={centre(active)} width={width} />
      )}
      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
