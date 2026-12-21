import { Blank, Loading } from './SectionParts'

/** Holds a page's place while its code arrives: a heading, a picture and a few lines, in the site's own grid. */
export function PageSkeleton() {
  return (
    <Loading>
      <div className="frame min-h-dvh max-w-none pt-14 md:pt-24">
        <Blank className="h-16 max-w-xl md:h-24" />
        <div className="mt-14 grid gap-10 lg:grid-cols-12">
          <Blank className="aspect-3/2 lg:col-span-7" />
          <div className="flex flex-col justify-end gap-3 lg:col-span-4 lg:col-start-9">
            <Blank className="h-5" />
            <Blank className="h-5 w-4/5" />
            <Blank className="h-5 w-3/5" />
          </div>
        </div>
      </div>
    </Loading>
  )
}
