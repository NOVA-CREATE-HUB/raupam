export interface Board {
  /** Width of each column in whole pixels, gap not included. */
  columns: number[]
  rows: number
  cellHeight: number
}

const MAX_CELL = 46
const MIN_CELL = 13
export const GAP = 2

/** Whole words onto rows; a word longer than a row is the only thing ever cut. */
export function wrap(line: string, columns: number): string[] {
  const rows: string[] = []
  let row = ''
  for (const word of line.toLocaleUpperCase().split(/\s+/).filter(Boolean)) {
    let rest = Array.from(word)
    if (row && row.length + 1 + rest.length <= columns) {
      row += ` ${word}`
      continue
    }
    if (row) rows.push(row)
    while (rest.length > columns) {
      rows.push(rest.slice(0, columns).join(''))
      rest = rest.slice(columns)
    }
    row = rest.join('')
  }
  if (row) rows.push(row)
  return rows
}

/** The largest flaps with which every line fits in a sensible number of rows. */
export function planBoard(lines: string[], width: number): Board {
  const allowed = width < 480 ? 5 : width < 900 ? 4 : 3
  const smallest = Math.ceil((width + GAP) / (MAX_CELL + GAP))
  const most = Math.max(smallest, Math.floor((width + GAP) / (MIN_CELL + GAP)))
  const rowsAt = (columns: number) => Math.max(1, ...lines.map((line) => wrap(line, columns).length))
  let count = smallest
  while (count < most && rowsAt(count) > allowed) count++
  const cell = Math.floor((width + GAP) / count) - GAP
  // Spare pixels go to the first columns, so that both edges line up and stay sharp.
  const spare = width + GAP - count * (cell + GAP)
  return {
    columns: Array.from({ length: count }, (_, i) => cell + (i < spare ? 1 : 0)),
    rows: rowsAt(count),
    cellHeight: Math.round((cell * 1.5) / 2) * 2 + 1,
  }
}

/** One character for every flap, row by row. */
export function charsFor(line: string, { columns, rows }: Board): string[] {
  const wrapped = wrap(line, columns.length)
  return Array.from({ length: rows }, (_, i) => {
    const row = Array.from(wrapped[i] ?? '')
    return Array.from(columns, (_, j) => row[j] ?? ' ')
  }).flat()
}
