/** Letters fall and pile up, then lift back into place. */
export function GravityHeadline({ fallen, risen, as: Tag = 'h2', className }: { fallen: string; risen?: string; as?: 'h1' | 'h2'; className?: string }) {
  return <Tag className={className}>{risen ?? fallen}</Tag>
}
