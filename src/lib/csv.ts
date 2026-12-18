/*
 * CSV for spreadsheets (RFC 4180): comma-separated, CRLF line ends, and fields quoted
 * when they hold a comma, a quote or a line break. Files start with a UTF-8 byte-order
 * mark so Excel reads accented letters correctly.
 */

export const CSV_BOM = '\uFEFF';

/** Quotes a field when needed, doubling any quotes inside it. */
export function csvField(text: string): string {
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/**
 * Text that a spreadsheet would run as a formula (starting with =, +, -, @, a tab or a
 * carriage return) gets a leading apostrophe, so a product called "=1+1" stays text.
 * Only for text values: numbers are written as they are.
 */
export function guardFormula(text: string): string {
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

/** Header row plus data rows, each line ending in CRLF. */
export function toCsv(columns: readonly string[], rows: readonly (readonly string[])[]): string {
  return [columns, ...rows].map((row) => row.map(csvField).join(',')).join('\r\n') + '\r\n';
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** A timestamp as local date and time, "2026-12-18 14:05:09", which spreadsheets read as a date. */
export function formatTimestamp(ms: number): string {
  const d = new Date(ms);
  return (
    `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ` +
    `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
  );
}
