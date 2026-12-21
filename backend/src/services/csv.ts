/** Quotes a cell, and stops spreadsheets from running a visitor's text as a formula. */
function cell(value: string): string {
  let text = value
  if (/^\s*[=+\-@\t\r|＝＋－＠]/.test(text) && !/^\+\d+$/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

/** Ghana keeps GMT all year, so the headings say GMT. Spreadsheets read this form as a date. */
export const gmt = (instant: string | null) => (instant ? new Date(instant).toISOString().slice(0, 16).replace('T', ' ') : '')

export const yesNo = (value: boolean) => (value ? 'Yes' : 'No')

/** Each column is its heading and how to read its value from a row. */
export function toCsv<Row>(rows: Row[], columns: [heading: string, value: (row: Row) => string][]): string {
  const lines = [columns.map(([heading]) => cell(heading)), ...rows.map((row) => columns.map(([, value]) => cell(value(row))))]
  // The byte order mark tells Excel that the file is UTF-8.
  return `\ufeff${lines.map((line) => line.join(',')).join('\r\n')}`
}
