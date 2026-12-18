import type { CSSProperties, ReactNode } from 'react';
import type { SeriesSlot } from './scale';

export interface TooltipRow {
  key: string;
  /** The number, shown strongest. */
  value: string;
  name: string;
  /** Key drawn before the row: a series line, or the dashed reference line. */
  mark: SeriesSlot | 'reference';
}

/**
 * The hover/focus readout: title, then one row per series (value first, then its
 * name). Placed beside the active position, on the side with more room. All text is
 * rendered by React, which escapes it.
 */
export function ChartTooltip({
  title,
  rows,
  note,
  x,
  width,
}: {
  title: string;
  rows: readonly TooltipRow[];
  note?: string;
  /** Position of the active mark, in px from the chart's left edge. */
  x: number;
  width: number;
}) {
  const style: CSSProperties = x < width / 2 ? { left: x + 12 } : { right: width - x + 12 };
  return (
    <div className="chart-tooltip" style={style} aria-hidden="true">
      <p className="chart-tooltip-title">{title}</p>
      {rows.map((row) => (
        <p key={row.key} className="chart-tooltip-row">
          <SeriesKey mark={row.mark} />
          <strong>{row.value}</strong>
          <span>{row.name}</span>
        </p>
      ))}
      {note && <p className="chart-tooltip-note">{note}</p>}
    </div>
  );
}

/** A short line in a series colour (or dashed, for a reference line), for legends and tooltips. */
export function SeriesKey({ mark }: { mark: SeriesSlot | 'reference' }) {
  return <span className={mark === 'reference' ? 'chart-key chart-key-reference' : `chart-key series-${mark}`} aria-hidden="true" />;
}

/** Legend for charts with two or more series. */
export function ChartLegend({ items }: { items: readonly { key: string; name: string; mark: SeriesSlot | 'reference' }[] }) {
  return (
    <ul className="chart-legend">
      {items.map((item) => (
        <li key={item.key}>
          <SeriesKey mark={item.mark} />
          {item.name}
        </li>
      ))}
    </ul>
  );
}

/** The chart's numbers as a table, folded away under the chart. */
export function ChartTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: readonly string[];
  rows: readonly { key: string; cells: readonly ReactNode[] }[];
}) {
  return (
    <details className="chart-table">
      <summary>Show as a table</summary>
      <div className="chart-table-scroll">
        <table>
          <caption className="visually-hidden">{caption}</caption>
          <thead>
            <tr>
              {columns.map((column, index) => (
                <th key={column} scope="col" className={index > 0 ? 'num' : undefined}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                {row.cells.map((cell, index) =>
                  index === 0 ? (
                    <th key={index} scope="row">
                      {cell}
                    </th>
                  ) : (
                    <td key={index} className="num">
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
