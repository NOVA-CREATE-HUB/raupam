import ReactMarkdown from 'react-markdown'
import { Link } from 'react-router-dom'
import { isPage, linkTarget } from '../lib/content'

/** react-markdown never outputs raw HTML, so editors cannot inject scripts. */
export default function MarkdownText({ children }: { children: string }) {
  return (
    <ReactMarkdown
      components={{
        h1: 'h2',
        a: ({ href = '', children }) =>
          isPage(href) ? (
            <Link to={href}>{children}</Link>
          ) : (
            <a href={href} {...linkTarget(href)}>
              {children}
            </a>
          ),
        img: ({ src, alt }) => <img src={src} alt={alt ?? ''} loading="lazy" />,
      }}
    >
      {children}
    </ReactMarkdown>
  )
}
