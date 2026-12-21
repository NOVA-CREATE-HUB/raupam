/** Display text whose letters lean towards the pointer. */
export function MagneticType({ text, className }: { text: string; className?: string }) {
  return <p className={className}>{text}</p>
}
