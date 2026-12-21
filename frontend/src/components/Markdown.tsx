import { lazy, Suspense } from 'react'

const MarkdownText = lazy(() => import('./MarkdownText'))

/** The words without their marks, to hold the place for the moment before the renderer arrives. */
const plain = (text: string) =>
  text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(-{3,}|\*{3,}|_{3,})\s*$/gm, '')
    .replace(/^\s*(#+|>|[-*]|\d+\.)\s+/gm, '')
    .replace(/[*_`]/g, '')
    .split(/\n{2,}/)
    .filter((paragraph) => paragraph.trim())

/** Renders CMS text. */
export function Markdown({ children, className = '' }: { children: string; className?: string }) {
  return (
    <div dir="auto" className={`prose-raupam ${className}`}>
      <Suspense fallback={plain(children).map((paragraph, i) => <p key={i}>{paragraph}</p>)}>
        <MarkdownText>{children}</MarkdownText>
      </Suspense>
    </div>
  )
}
