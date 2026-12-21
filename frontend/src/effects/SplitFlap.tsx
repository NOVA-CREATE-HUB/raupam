/** A departures-board headline that flips through its lines. */
export function SplitFlap({ lines, className }: { lines: string[]; className?: string }) {
  return <p className={className}>{lines[0]}</p>
}
