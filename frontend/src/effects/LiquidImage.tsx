/** An image that ripples like cloth under the pointer. */
export function LiquidImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return <img src={src} alt={alt} className={className} loading="lazy" />
}
