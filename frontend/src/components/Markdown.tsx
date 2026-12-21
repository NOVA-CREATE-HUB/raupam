import ReactMarkdown from 'react-markdown'
import { Link } from 'react-router-dom'

/** Renders CMS text. react-markdown never outputs raw HTML, so editors cannot inject scripts. */
export function Markdown({ children, className = '' }: { children: string; className?: string }) {
  return (
    <div className={`prose-raupam ${className}`}>
      <ReactMarkdown
        components={{
          h1: 'h2',
          a: ({ href = '', children }) =>
            href.startsWith('/') ? (
              <Link to={href}>{children}</Link>
            ) : (
              <a href={href} rel="noreferrer" target="_blank">
                {children}
              </a>
            ),
          img: ({ src, alt }) => <img src={src} alt={alt ?? ''} loading="lazy" />,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  )
}
