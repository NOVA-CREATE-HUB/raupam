import Image from '@tiptap/extension-image'
import { Markdown, MarkdownManager } from '@tiptap/markdown'
import StarterKit from '@tiptap/starter-kit'

/** Only what the public site can show: its Markdown renderer has no underline or strikethrough. */
export const extensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3, 4] },
    strike: false,
    underline: false,
    link: { openOnClick: false, defaultProtocol: 'https', HTMLAttributes: { target: null, rel: null } },
  }),
  Image.configure({ inline: true }),
  Markdown,
]

/**
 * The serializer writes every &, < and > as an entity, and puts a backslash before every underscore. Keep the plain
 * character wherever Markdown reads it the same way. A backslash left in a web address would become part of it when
 * the text is next opened.
 */
function plainCharacters(markdown: string): string {
  return markdown
    .split(/(```[\s\S]*?```|`[^`\n]*`)/)
    .map((part, i) =>
      i % 2 // code is never escaped
        ? part
        : part
            .replace(/&lt;(?![a-z/!?])/gi, '<')
            .replace(/(?<=\S[^\n]*)&gt;/g, '>')
            .replace(/&amp;(?!#?\w+;)/g, '&')
            .replace(/(?<=[\p{L}\p{N}])\\_(?=[\p{L}\p{N}])/gu, '_'),
    )
    .join('')
}

/** Drops the empty paragraphs the editor keeps at the end for the cursor. */
export const tidy = (markdown: string) => plainCharacters(markdown).replace(/(\s|&nbsp;)+$/, '')

/** Only the letters and numbers, of any script. */
const words = (text: string) => text.replace(/&(nbsp|amp|lt|gt);|[^\p{L}\p{N}]+/gu, '')

let manager: MarkdownManager | undefined

/** False when text holds something the visual editor would lose, such as a table. */
export function survivesEditor(markdown: string): boolean {
  manager ??= new MarkdownManager({ extensions })
  // Bare web addresses are written out twice when they become links, so only a loss counts.
  return words(manager.serialize(manager.parse(markdown))).length >= words(markdown).length
}
