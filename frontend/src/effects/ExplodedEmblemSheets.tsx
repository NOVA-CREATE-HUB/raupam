/**
 * The emblem's three sheets. The cut-outs share one square canvas, so each is
 * drawn at full size. Where one shape covers another in the emblem, the lower
 * one has a hole; the patches here close those holes for when the sheets part.
 * Their colours are the artwork's own, so they do not follow the theme.
 */

const LAYER = '/images/derived/layer-'
const PAINT = '#dfb44c'
const OUTLINE = '#100302'

const fill = 'absolute inset-0 size-full'
const image = { alt: '', width: 1000, height: 1000, draggable: false, loading: 'lazy' as const }

/** The arms hide a short length of cloth on each side. It is filled with the weave just above it. */
export function ClothSheet() {
  return (
    <>
      <svg viewBox="0 0 1000 1000" className={fill}>
        <clipPath id="cloth-gap-left">
          <path d="M271 586 398 515 446 558 340 651Z" />
        </clipPath>
        <clipPath id="cloth-gap-right">
          <path d="M728 586 602 521 551 559 655 651Z" />
        </clipPath>
        <g clipPath="url(#cloth-gap-left)">
          <image href={`${LAYER}cloth.webp`} width="1000" height="1000" transform="matrix(1.0386 -0.1265 0.2477 1.0852 -90.2 44.6)" />
        </g>
        <g clipPath="url(#cloth-gap-right)">
          <image href={`${LAYER}cloth.webp`} width="1000" height="1000" transform="matrix(1.0692 0.0938 -0.3062 1.0574 59.8 -41.7)" />
        </g>
      </svg>
      <img {...image} src={`${LAYER}cloth.webp`} className={fill} />
    </>
  )
}

/** The clasped hands hide the middle of the continent. */
export function ContinentSheet() {
  return (
    <>
      <img {...image} src={`${LAYER}continent.webp`} className={fill} />
      <svg viewBox="0 0 1000 1000" className={fill} strokeLinejoin="round" strokeLinecap="round">
        <path
          fill={PAINT}
          d="M441 442 444 424 452 410 478 398 510 397 535 408 550 426 555 448 551 474 558 490 573 503 572 516 560 527 552 534 546 552 520 543 500 560 482 545 474 526 479 508 477 494 469 477 463 464 465 448 453 446Z"
        />
        <path fill={PAINT} d="M589 517 600 523 596 541 589 552 583 548 584 531Z" />
        <g fill="none" stroke={OUTLINE} strokeWidth="5">
          <path d="M442 444 453 446 465 448 463 464 469 477 477 494 479 508 474 526 477 536" />
          <path d="M572 505 572 516 560 527 552 534 551 544 544 554" />
          <path d="M600 523 596 541 589 552 583 548 584 531 589 517" />
        </g>
      </svg>
    </>
  )
}

/** Both figures share a sheet: whatever else comes away, they keep hold of each other. */
export function FiguresSheet({ ringHands }: { ringHands: boolean }) {
  return (
    <>
      <img {...image} src={`${LAYER}figure-left.webp`} className={fill} />
      <img {...image} src={`${LAYER}figure-right.webp`} className={fill} />
      <svg viewBox="0 0 1000 1000" className={`${fill} text-accent transition-opacity duration-500 ${ringHands ? '' : 'opacity-0'}`}>
        <circle cx="497" cy="440" r="86" fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
    </>
  )
}
