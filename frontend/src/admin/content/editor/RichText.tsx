import Placeholder from '@tiptap/extension-placeholder'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import { Bold, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Quote, Redo2, Undo2, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import { Dialog } from '../../../components/ui/Dialog'
import { Input } from '../../../components/ui/Field'
import { MediaPicker } from '../../library/MediaPicker'
import { extensions, survivesEditor, tidy } from './markdown'

interface Props {
  label: string
  /** Markdown */
  value: string
  onChange: (markdown: string) => void
  disabled?: boolean
  error?: string
  placeholder?: string
  /** A small box for short texts, without headings or images. */
  compact?: boolean
}

export function RichText(props: Props) {
  // Decided once: text the visual editor cannot hold is edited as plain Markdown, so nothing is lost.
  const [visual] = useState(() => survivesEditor(props.value))
  return visual ? <VisualEditor {...props} /> : <SourceEditor {...props} />
}

function SourceEditor({ label, value, onChange, disabled, error }: Props) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <p id={`${id}-note`} className="mt-1 mb-3 text-sm text-muted">
        {error ?? 'This text uses formatting that the visual editor would drop, such as a table, so it is shown as Markdown.'}
      </p>
      <textarea
        id={id}
        dir="auto"
        value={value}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-note`}
        onChange={(event) => onChange(event.target.value)}
        className="field-sizing-content min-h-80 w-full rounded-md bg-bg p-4 font-mono text-sm leading-relaxed"
      />
    </div>
  )
}

function VisualEditor({ label, value, onChange, disabled = false, error, placeholder = 'Start writing', compact = false }: Props) {
  const id = useId()
  const emitted = useRef(value)
  const latest = useRef(onChange)
  useEffect(() => {
    latest.current = onChange
  }, [onChange])

  const editor = useEditor({
    extensions: [...extensions, Placeholder.configure({ placeholder })],
    content: value,
    contentType: 'markdown',
    editable: !disabled,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': label,
        'aria-invalid': String(Boolean(error)),
        ...(error && { 'aria-describedby': `${id}-error` }),
        dir: 'auto',
        class: `prose-raupam focus:outline-none ${compact ? 'min-h-24 px-4 py-3 text-base' : 'min-h-96 max-w-[72ch] py-6 text-lg'}`,
      },
    },
    onUpdate: ({ editor }) => {
      const markdown = tidy(editor.getMarkdown())
      if (markdown === emitted.current) return
      emitted.current = markdown
      latest.current(markdown)
    },
  })

  // Follow changes that did not come from typing here, such as loading a newer version.
  useEffect(() => {
    if (value.trim() === emitted.current.trim()) return
    emitted.current = value
    editor.commands.setContent(value, { contentType: 'markdown', emitUpdate: false })
  }, [editor, value])

  useEffect(() => editor.setEditable(!disabled, false), [editor, disabled])

  return (
    <div className={compact ? 'rounded-md border border-muted/60 focus-within:border-ink' : ''}>
      {!disabled && <Toolbar editor={editor} label={`Formatting for ${label.toLowerCase()}`} compact={compact} />}
      <EditorContent
        editor={editor}
        className="[&_.ProseMirror>:first-child]:mt-0 [&_.is-editor-empty:first-child]:before:pointer-events-none [&_.is-editor-empty:first-child]:before:float-left [&_.is-editor-empty:first-child]:before:h-0 [&_.is-editor-empty:first-child]:before:text-muted [&_.is-editor-empty:first-child]:before:content-[attr(data-placeholder)] [&_.ProseMirror-selectednode]:outline-2 [&_.ProseMirror-selectednode]:outline-accent"
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="border-l border-accent pl-3 text-sm font-medium">
          {error}
        </p>
      )}
    </div>
  )
}

interface Tool {
  name: string
  icon: LucideIcon
  run: () => void
  on?: boolean
  off?: boolean
  /** Left out of the compact toolbar */
  full?: boolean
  /** Starts a new group */
  gap?: boolean
}

function Toolbar({ editor, label, compact }: { editor: Editor; label: string; compact: boolean }) {
  const bar = useRef<HTMLDivElement>(null)
  const [dialog, setDialog] = useState<'link' | 'image'>()
  const [current, setCurrent] = useState(0)
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      h2: editor.isActive('heading', { level: 2 }),
      h3: editor.isActive('heading', { level: 3 }),
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      link: editor.isActive('link'),
      bullets: editor.isActive('bulletList'),
      numbers: editor.isActive('orderedList'),
      quote: editor.isActive('blockquote'),
      undo: editor.can().undo(),
      redo: editor.can().redo(),
    }),
  })
  const chain = () => editor.chain().focus()

  const all: Tool[] = [
    { name: 'Heading', icon: Heading2, run: () => chain().toggleHeading({ level: 2 }).run(), on: state.h2, full: true },
    { name: 'Smaller heading', icon: Heading3, run: () => chain().toggleHeading({ level: 3 }).run(), on: state.h3, full: true },
    { name: 'Bold', icon: Bold, run: () => chain().toggleBold().run(), on: state.bold, gap: !compact },
    { name: 'Italic', icon: Italic, run: () => chain().toggleItalic().run(), on: state.italic },
    { name: 'Link', icon: Link2, run: () => setDialog('link'), on: state.link },
    { name: 'Bulleted list', icon: List, run: () => chain().toggleBulletList().run(), on: state.bullets, gap: true },
    { name: 'Numbered list', icon: ListOrdered, run: () => chain().toggleOrderedList().run(), on: state.numbers },
    { name: 'Quote', icon: Quote, run: () => chain().toggleBlockquote().run(), on: state.quote, full: true },
    { name: 'Image', icon: ImagePlus, run: () => setDialog('image'), full: true },
    { name: 'Undo', icon: Undo2, run: () => chain().undo().run(), off: !state.undo, gap: true },
    { name: 'Redo', icon: Redo2, run: () => chain().redo().run(), off: !state.redo },
  ]
  const tools = all.filter((tool) => !compact || !tool.full)

  /** One Tab stop for the whole bar; arrows move along it. */
  function onKeyDown(event: KeyboardEvent) {
    const to = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: tools.length - 1 }[event.key]
    if (to === undefined) return
    event.preventDefault()
    const next = (to + tools.length) % tools.length
    setCurrent(next)
    bar.current?.querySelectorAll('button')[next]?.focus()
  }

  return (
    <>
      <div
        ref={bar}
        role="toolbar"
        aria-label={label}
        onKeyDown={onKeyDown}
        className={`flex flex-wrap items-center border-b ${compact ? 'px-1' : 'sticky top-(--editor-bar) z-10 bg-surface py-1'}`}
      >
        {tools.map(({ name, icon: Icon, run, on, off, gap }, i) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={on}
            aria-disabled={off}
            tabIndex={i === current ? 0 : -1}
            onFocus={() => setCurrent(i)}
            onMouseDown={(event) => event.preventDefault()} // keeps the selection in the text
            onClick={() => !off && run()}
            className={`grid size-11 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-bg hover:text-ink focus-visible:-outline-offset-2 aria-disabled:opacity-35 aria-pressed:bg-line aria-pressed:text-ink ${gap ? 'sm:ml-2' : ''}`}
          >
            <Icon size={18} aria-hidden />
          </button>
        ))}
      </div>
      {dialog === 'link' && <LinkDialog editor={editor} onClose={() => setDialog(undefined)} />}
      {dialog === 'image' && <ImageDialog editor={editor} onClose={() => setDialog(undefined)} />}
    </>
  )
}

/** A page of this site, a web address, an email or a phone number. Returns null for anything else. */
function readLink(text: string): string | null {
  const value = text.trim()
  if (value === '/' || /^(\/[^/\s]|#|https?:\/\/|mailto:|tel:)\S*$/i.test(value)) return value
  if (/^[^\s@/]+@[^\s@/]+\.\w+$/.test(value)) return `mailto:${value}`
  return /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(value) ? `https://${value}` : null
}

function LinkDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const existing: string = editor.getAttributes('link').href ?? ''
  const needsText = editor.state.selection.empty && !existing
  const [href, setHref] = useState(existing)
  const [text, setText] = useState('')
  const [error, setError] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const address = readLink(href)
    if (!address) return setError('Use a page such as /join, or a full web address such as https://example.org')
    onClose()
    const chain = editor.chain().focus()
    if (!needsText) return void chain.extendMarkRange('link').setLink({ href: address }).run()
    chain
      .insertContent([
        { type: 'text', text: text.trim() || href.trim(), marks: [{ type: 'link', attrs: { href: address } }] },
        { type: 'text', text: ' ' },
      ])
      .run()
  }

  return (
    <Dialog open onClose={onClose} title={existing ? 'Change link' : 'Add a link'}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <Input label="Address" autoFocus value={href} error={error} hint="A page such as /join, a web address or an email" onChange={(event) => setHref(event.target.value)} />
        {needsText && <Input label="Words to show" value={text} onChange={(event) => setText(event.target.value)} />}
        <div className="flex flex-wrap justify-end gap-3">
          {existing && (
            <Button
              variant="outline"
              onClick={() => {
                onClose()
                editor.chain().focus().extendMarkRange('link').unsetLink().run()
              }}
            >
              Remove link
            </Button>
          )}
          <Button type="submit">{existing ? 'Change link' : 'Add link'}</Button>
        </div>
      </form>
    </Dialog>
  )
}

function ImageDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const [src, setSrc] = useState('')
  const [alt, setAlt] = useState('')
  const [error, setError] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!alt.trim()) return setError('Describe the image for people who cannot see it')
    onClose()
    // Spaces and square brackets would end the Markdown early.
    const image = { type: 'image', attrs: { src: src.replaceAll(' ', '%20'), alt: alt.trim().replaceAll('[', '(').replaceAll(']', ')') } }
    editor.chain().focus().insertContent([{ type: 'paragraph', content: [image] }, { type: 'paragraph' }]).run()
  }

  return (
    <Dialog open onClose={onClose} title="Add an image">
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <MediaPicker
          label="Image"
          kinds={['image']}
          value={src}
          onChange={(url, media) => {
            setSrc(url)
            // A replaced picture must not keep the last one's description.
            setAlt(media?.alt || (src ? '' : alt))
          }}
        />
        <Input label="What the image shows" value={alt} error={error} hint="Read aloud to people who cannot see it" onChange={(event) => setAlt(event.target.value)} />
        <div className="flex justify-end">
          <Button type="submit" disabled={!src}>
            Add image
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
