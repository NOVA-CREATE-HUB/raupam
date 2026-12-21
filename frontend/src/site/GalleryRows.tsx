import type { CSSProperties, ReactNode } from 'react'
import { LiquidImage } from '../effects/LiquidImage'
import { Reveal } from '../components/Reveal'
import { useImageSizes, useNear, type Size } from './GalleryImages'
import { Blank, Loading } from './SectionParts'

export interface Work {
  key: string
  /** Blank for a video or document without a cover image. */
  url: string
  alt: string
  caption?: ReactNode
  /** Shown in place of the image when there is none. */
  cover?: ReactNode
  /** Wraps the picture, for example in a link. */
  wrap?: (picture: ReactNode) => ReactNode
}

/** How many works hang in each row, in turn. A lone work gets the wall to itself. */
const RHYTHM = [1, 3, 3, 1, 2]
/** Rows start and end at different places, so the wall never settles into a grid. */
const INSETS = ['', 'lg:pl-[7%]', 'lg:pr-[7%]', '', 'lg:px-[5%]']

/** The shape of a cover shown in place of a picture. */
const COVER: Size = { width: 720, height: 480 }

function hang(works: Work[]) {
  const rows: Work[][] = []
  for (let at = 0, turn = 0; at < works.length; turn++) {
    const count = RHYTHM[turn % RHYTHM.length]!
    rows.push(works.slice(at, at + count))
    at += count
  }
  return rows
}

/**
 * Hangs works the way a gallery does. In each row the works cover a similar area, share one
 * baseline and keep their own proportions; small images are not enlarged until they blur.
 */
export function GalleryRows({ works }: { works: Work[] }) {
  return (
    <div className="flex flex-col gap-14 md:gap-20 lg:gap-28">
      {hang(works).map((row, r) => (
        <Row key={row[0]!.key} row={row} r={r} />
      ))}
    </div>
  )
}

/** Its pictures are only asked for when it comes near, so a long wall does not load all at once. */
function Row({ row, r }: { row: Work[]; r: number }) {
  const [ref, near] = useNear<HTMLDivElement>()
  const { ready, sizeOf, frameOf } = useImageSizes(row.map((work) => work.url), near)
  const frames = row.map((work) => frameOf(work.url) ?? COVER)
  const columns = frames.map(({ width, height }) => `minmax(0, ${Math.sqrt(width / height).toFixed(3)}fr)`).join(' ')
  const alone = row.length === 1
  return (
    <div
      ref={ref}
      style={{ '--columns': alone ? '1fr' : columns } as CSSProperties}
      className={`grid gap-14 md:grid-cols-(--columns) md:gap-x-8 md:gap-y-4 lg:gap-x-12 ${INSETS[r % INSETS.length]}`}
    >
      {row.map((work, i) => (
        <Hanging
          key={work.key}
          work={work}
          size={sizeOf(work.url) ?? frames[i]!}
          state={!frameOf(work.url) ? 'failed' : near && ready ? 'ready' : 'waiting'}
          alone={alone}
          shift={(r + i) % 2 === 1}
          delay={i * 0.12}
        />
      ))}
    </div>
  )
}

interface HangingProps {
  work: Work
  size: Size
  /** 'failed' also stands for a work that has no picture. */
  state: 'waiting' | 'ready' | 'failed'
  alone: boolean
  shift: boolean
  delay: number
}

function Hanging({ work, size, state, alone, shift, delay }: HangingProps) {
  const { cover, url, alt, caption, wrap = (picture) => picture } = work
  const ratio = size.width / size.height
  const widest = `${Math.round(size.width * 1.15)}px`
  const picture = (
    <span className="block w-full overflow-hidden" style={{ aspectRatio: `${size.width} / ${size.height}` }}>
      {state === 'waiting' ? (
        <Blank className="size-full" />
      ) : state === 'failed' ? (
        cover ?? <span className="grid size-full place-items-center bg-surface p-6 text-center text-sm text-muted">{alt}</span>
      ) : (
        <LiquidImage src={url} alt={alt} className="block size-full object-cover" />
      )}
    </span>
  )
  // On phones tall works stay narrower and change sides, so the rhythm carries over.
  const phone = `${ratio < 0.9 ? 'max-md:w-3/4' : ''} ${shift ? 'max-md:justify-self-end' : ''}`
  // A lone work has its label beside it. In a row, a subgrid lines up the pictures' feet and the labels.
  const layout = alone
    ? `flex w-full flex-col gap-4 lg:items-end lg:gap-8 ${shift ? 'lg:flex-row-reverse' : 'lg:flex-row'}`
    : 'w-full md:row-span-2 md:grid md:grid-rows-subgrid'

  return (
    <Reveal delay={delay} className={`${layout} ${phone}`}>
      <figure className="contents">
        <div className="w-full self-end" style={{ maxWidth: alone ? `min(${widest}, calc(82vh * ${ratio.toFixed(3)}))` : widest }}>
          {wrap(picture)}
        </div>
        {caption && <figcaption className={alone ? 'max-lg:self-start lg:max-w-64 lg:shrink' : 'mt-4 md:mt-0'}>{caption}</figcaption>}
      </figure>
    </Reveal>
  )
}

export function WallSkeleton() {
  return (
    <Loading>
      <div className="flex min-h-dvh flex-col gap-14">
        <Blank className="aspect-3/2 w-full max-w-4xl" />
        <div className="grid items-end gap-8 md:grid-cols-3">
          <Blank className="aspect-2/1" />
          <Blank className="aspect-2/1 max-md:hidden" />
          <Blank className="aspect-5/7 max-md:hidden" />
        </div>
      </div>
    </Loading>
  )
}
