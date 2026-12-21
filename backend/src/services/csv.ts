/** Quotes a cell, and stops spreadsheets from running a visitor's text as a formula. */
function cell(value: unknown): string {
  let text = String(value ?? '')
  if (/^\s*[=+\-@\t\r|＝＋－＠]/.test(text) && !/^\+\d+$/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

export function toCsv<Row extends object>(rows: Row[], columns: (keyof Row & string)[]): string {
  const lines = [columns.map(cell), ...rows.map((row) => columns.map((column) => cell(row[column])))]
  // The byte order mark tells Excel that the file is UTF-8.
  return `\ufeff${lines.map((line) => line.join(',')).join('\r\n')}`
}
