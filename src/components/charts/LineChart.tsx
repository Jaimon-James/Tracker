import { useState, type PointerEvent } from 'react';
import { ChartLegend, ChartTooltip, type TooltipRow } from './ChartParts';
import { PLOT_PADDING, rangeAxis, stepIndex, zeroAxis, type SeriesSlot } from './scale';
import { useWidth } from './useWidth';

export interface LinePoint {
  x: number;
  value: number;
}

export interface LineSeries {
  key: string;
  name: string;
  slot: SeriesSlot;
  /** Points in any order. */
  points: readonly LinePoint[];
}

interface LineChartProps {
  series: readonly LineSeries[];
  /** Accessible name of the chart. */
  label: string;
  /**
   * Lay x out as this many equal columns (x is the column index), so the chart lines up
   * with a ColumnChart of the same width above or below it. Without it, x is spread
   * evenly between the smallest and the largest x.
   */
  bands?: number;
  /** Axis labels; ones that would collide are left out. */
  xLabels: readonly { x: number; label: string }[];
  /** Tooltip heading for a position, e.g. the date. */
  titleFor: (x: number) => string;
  formatValue: (value: number) => string;
  formatTick: (value: number) => string;
  /** Start the value axis at zero (default: fit the data). */
  zeroBased?: boolean;
  height?: number;
}

/** Room on the right for the series names at the line ends. */
const END_LABEL_ROOM = 76;
const MARKER_LIMIT = 60;

/**
 * Lines over time. With two or more series there is a legend and each line is named
 * at its end. A crosshair follows the pointer (or the arrow keys) and the tooltip
 * lists every series at that position.
 */
export function LineChart({
  series,
  label,
  bands,
  xLabels,
  titleFor,
  formatValue,
  formatTick,
  zeroBased = false,
  height = 180,
}: LineChartProps) {
  const [containerRef, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const multi = series.length > 1;
  const pad = { ...PLOT_PADDING, right: multi ? END_LABEL_ROOM : PLOT_PADDING.right };
  const plotWidth = Math.max(0, width - pad.left - pad.right);
  const plotHeight = height - pad.top - pad.bottom;

  const sorted = series.map((line) => ({ ...line, points: [...line.points].sort((a, b) => a.x - b.x) }));
  const values = sorted.flatMap((line) => line.points.map((point) => point.value));
  const xs = [...new Set(sorted.flatMap((line) => line.points.map((point) => point.x)))].sort((a, b) => a - b);

  const axis = values.length === 0 ? zeroAxis(0) : zeroBased ? zeroAxis(Math.max(...values)) : rangeAxis(Math.min(...values), Math.max(...values));
  const y = (value: number) => pad.top + plotHeight * (1 - (value - axis.min) / (axis.max - axis.min));

  const xMin = Math.min(...xs, ...xLabels.map((item) => item.x));
  const xMax = Math.max(...xs, ...xLabels.map((item) => item.x));
  const x = (value: number) => {
    if (bands) return pad.left + ((value + 0.5) * plotWidth) / bands;
    if (xMax === xMin) return pad.left + plotWidth / 2;
    return pad.left + ((value - xMin) / (xMax - xMin)) * plotWidth;
  };

  // Keep axis labels at least 44px apart, always keeping the first.
  const shownLabels: { x: number; label: string }[] = [];
  for (const item of xLabels) {
    const last = shownLabels.at(-1);
    if (!last || x(item.x) - x(last.x) >= 44) shownLabels.push(item);
  }

  // Names at the line ends, nudged apart when they would overlap.
  const endLabels = multi
    ? sorted
        .filter((line) => line.points.length > 0)
        .map((line) => {
          const last = line.points[line.points.length - 1];
          return { key: line.key, name: line.name, x: x(last.x) + 8, y: y(last.value) };
        })
        .sort((a, b) => a.y - b.y)
    : [];
  for (let index = 1; index < endLabels.length; index++) {
    endLabels[index].y = Math.max(endLabels[index].y, endLabels[index - 1].y + 14);
  }

  const activeX = active !== null ? xs[active] : undefined;
  const pointAt = (line: (typeof sorted)[number], at: number) => line.points.find((point) => point.x === at);

  const nearest = (event: PointerEvent<SVGSVGElement>) => {
    if (xs.length === 0) return null;
    const px = event.clientX - event.currentTarget.getBoundingClientRect().left;
    let best = 0;
    xs.forEach((value, index) => {
      if (Math.abs(x(value) - px) < Math.abs(x(xs[best]) - px)) best = index;
    });
    return best;
  };

  const tooltipRows: TooltipRow[] =
    activeX === undefined
      ? []
      : sorted.map((line) => {
          const point = pointAt(line, activeX);
          return { key: line.key, value: point ? formatValue(point.value) : '–', name: line.name, mark: line.slot };
        });
  const announcement =
    activeX === undefined
      ? ''
      : [titleFor(activeX), ...tooltipRows.map((row) => `${row.name} ${row.value === '–' ? 'no data' : row.value}`)].join(', ');

  return (
    <>
      {multi && <ChartLegend items={series.map((line) => ({ key: line.key, name: line.name, mark: line.slot }))} />}
      <div ref={containerRef} className="chart" style={{ height }}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            tabIndex={0}
            role="group"
            aria-roledescription="chart"
            aria-label={`${label}. Use the arrow keys to read each value.`}
            onPointerDown={(event) => setActive(nearest(event))}
            onPointerMove={(event) => setActive(nearest(event))}
            onPointerLeave={(event) => {
              if (event.pointerType === 'mouse') setActive(null);
            }}
            onFocus={() => setActive((current) => current ?? (xs.length > 0 ? xs.length - 1 : null))}
            onBlur={() => setActive(null)}
            onKeyDown={(event) => {
              const next = stepIndex(event.key, active, xs.length);
              if (next === null) return;
              event.preventDefault();
              setActive(next);
            }}
          >
            <g aria-hidden="true">
              {axis.ticks.map((tick) => (
                <g key={tick}>
                  <line
                    className={tick === axis.min ? 'chart-baseline' : 'chart-grid'}
                    x1={pad.left}
                    x2={pad.left + plotWidth}
                    y1={y(tick)}
                    y2={y(tick)}
                  />
                  <text className="chart-tick" x={pad.left - 6} y={y(tick)} textAnchor="end" dominantBaseline="middle">
                    {formatTick(tick)}
                  </text>
                </g>
              ))}

              {shownLabels.map((item) => (
                <text key={item.x} className="chart-tick" x={x(item.x)} y={height - 6} textAnchor="middle">
                  {item.label}
                </text>
              ))}

              {activeX !== undefined && (
                <line className="chart-crosshair" x1={x(activeX)} x2={x(activeX)} y1={pad.top} y2={pad.top + plotHeight} />
              )}

              {sorted.map((line) => (
                <g key={line.key} className={`series-${line.slot}`}>
                  {line.points.length > 1 && (
                    <path
                      className="chart-line"
                      d={line.points.map((point, index) => `${index === 0 ? 'M' : 'L'}${x(point.x)},${y(point.value)}`).join('')}
                    />
                  )}
                  {line.points.map((point) => {
                    const isActive = point.x === activeX;
                    if (!isActive && line.points.length > MARKER_LIMIT) return null;
                    return (
                      <circle
                        key={point.x}
                        className={isActive ? 'chart-marker is-active' : 'chart-marker'}
                        cx={x(point.x)}
                        cy={y(point.value)}
                        r={isActive ? 5.5 : 4}
                      />
                    );
                  })}
                </g>
              ))}

              {endLabels.map((item) => (
                <text key={item.key} className="chart-end-label" x={item.x} y={item.y} dominantBaseline="middle">
                  {item.name}
                </text>
              ))}
            </g>
          </svg>
        )}
        {activeX !== undefined && (
          <ChartTooltip title={titleFor(activeX)} rows={tooltipRows} x={x(activeX)} width={width} />
        )}
        <p className="visually-hidden" aria-live="polite">
          {announcement}
        </p>
      </div>
    </>
  );
}
