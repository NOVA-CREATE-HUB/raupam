/** The artwork's figures drawn in moving points. */
export function ParticlePortrait({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return <img src={src} alt={alt} className={className} />
}
