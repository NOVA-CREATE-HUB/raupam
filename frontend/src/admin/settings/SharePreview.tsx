/** How a page looks when its link is shared. Cut where most apps cut it. */
export function SharePreview({ title, description, image, path }: { title: string; description: string; image: string; path: string }) {
  return (
    <figure className="max-w-md">
      <figcaption className="mb-2 text-sm text-muted">When someone shares this page</figcaption>
      <div className="overflow-hidden rounded-md bg-bg">
        <img src={image || '/images/derived/social-card.jpg'} alt="" className="aspect-[1.91] w-full object-cover" />
        <div className="px-4 py-3">
          <p className="truncate text-xs text-muted">
            {location.host}
            {path === '/' ? '' : path}
          </p>
          <p className="mt-0.5 line-clamp-2 text-sm font-semibold">{title}</p>
          <p className="mt-0.5 line-clamp-2 text-sm text-muted">{description}</p>
        </div>
      </div>
    </figure>
  )
}
