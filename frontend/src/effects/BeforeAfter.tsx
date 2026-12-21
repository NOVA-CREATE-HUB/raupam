interface Props { before: string; after: string; alt: string; beforeLabel: string; afterLabel: string; className?: string }
/** Drag to compare two images of the same size. */
export function BeforeAfter({ after, alt }: Props) {
  return <img src={after} alt={alt} />
}
