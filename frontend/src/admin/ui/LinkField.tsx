import { TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Input, Select } from '../../components/ui/Field'
import { api } from '../../lib/api'
import { pathOf, TYPE_NAMES } from '../../lib/content'
import type { ContentItem, ContentType, Page } from '../../lib/types'

interface Target {
  path: string
  title: string
}

/** The site's own sections, and the parts of them a link can open straight onto. */
const SECTIONS: { group: string; targets: Target[] }[] = [
  {
    group: 'Main sections',
    targets: [
      { path: '/', title: 'Home' },
      { path: '/about', title: 'About' },
      { path: '/work', title: 'Our work' },
      { path: '/programmes', title: 'Programmes' },
      { path: '/publications', title: 'Publications' },
      { path: '/library', title: 'Library' },
      { path: '/join', title: 'Join' },
    ],
  },
  {
    group: 'Parts of a section',
    targets: [
      { path: '/work?tab=pillars', title: 'Our work: the 12 pillars' },
      { path: '/work?tab=economy', title: 'Our work: economic engine' },
      { path: '/work?tab=training', title: 'Our work: training' },
      { path: '/work?tab=rituals', title: 'Our work: rituals and culture' },
      { path: '/library?tab=canon', title: 'Library: Canon Library' },
      { path: '/library?tab=film', title: 'Library: films and podcasts' },
      { path: '/library?tab=field', title: 'Library: field photography' },
      { path: '/library?tab=mural', title: 'Library: the mural' },
      { path: '/join?path=chapter', title: 'Join: a chapter' },
      { path: '/join?path=academy', title: 'Join: the Leadership Academy' },
      { path: '/join?path=fund', title: 'Join: the Cooperative Fund' },
      { path: '/join?path=policy', title: 'Join: policy, partnership or press' },
    ],
  },
]
const FIXED = SECTIONS.flatMap(({ targets }) => targets)
const TYPES: ContentType[] = ['page', 'pillar', 'initiative', 'story', 'gallery']
const ELSEWHERE = 'another-address'
const PAGE = 100

/** Real addresses that no list of pages would hold. */
const NOT_PAGES = /^\/(admin|uploads|images|unsubscribe)(\/|$)/

async function loadPublished() {
  const items: ContentItem[] = []
  for (;;) {
    const page = await api.get<Page<ContentItem>>(`/content?limit=${PAGE}&offset=${items.length}`)
    items.push(...page.items)
    if (!page.items.length || items.length >= page.count) return items
  }
}

const KEEP_MS = 30_000
let kept: { at: number; items: Promise<ContentItem[]> } | undefined

/** A form can hold a dozen of these fields, so they share one list. */
function usePublished() {
  const [items, setItems] = useState<ContentItem[]>()
  useEffect(() => {
    let live = true
    if (!kept || Date.now() - kept.at > KEEP_MS) {
      kept = { at: Date.now(), items: loadPublished() }
      kept.items.catch(() => (kept = undefined))
    }
    kept.items.then((all) => live && setItems(all)).catch(() => {})
    return () => {
      live = false
    }
  }, [])
  return items
}

interface LinkFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  hint?: string
  /** For links in Settings, which the site leaves out while their page is not public. */
  hides?: boolean
}

/** Where a button or link goes: a page of the site chosen by its name, or any address typed in. */
export function LinkField({ label, value, onChange, error, hint, hides }: LinkFieldProps) {
  const items = usePublished()
  const [typing, setTyping] = useState(false)
  const path = value.trim()
  const isPage = (address: string) => FIXED.some((page) => page.path === address) || Boolean(items?.some((item) => pathOf(item) === address))
  const elsewhere = typing || (path !== '' && !isPage(path) && (Boolean(items) || !path.startsWith('/')))
  const local = path.split(/[?#]/)[0]!.replace(/(.)\/$/, '$1')
  const missing = Boolean(items) && local.startsWith('/') && !local.startsWith('//') && !NOT_PAGES.test(local) && !isPage(local)
  const warning = missing && (
    <span className="flex gap-2 font-medium text-ink">
      <TriangleAlert size={16} strokeWidth={2} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
      {hides ? 'No published page has this address, so visitors do not see this link. It shows once the page is published.' : 'No published page has this address. Visitors who follow it would see “Page not found”.'}
    </span>
  )

  return (
    <div className="flex flex-col gap-3">
      <Select
        label={label}
        value={elsewhere ? ELSEWHERE : path}
        onChange={({ target }) => {
          const other = target.value === ELSEWHERE
          setTyping(other)
          if (!other) onChange(target.value)
        }}
        hint={elsewhere ? undefined : hint}
        error={elsewhere ? undefined : error}
      >
        {!path && <option value="">Choose a page</option>}
        {/* Until the list has arrived, the address stands in for the title. */}
        {!elsewhere && path && !isPage(path) && <option value={path}>{path}</option>}
        {SECTIONS.map(({ group, targets }) => (
          <optgroup key={group} label={group}>
            {targets.map((page) => (
              <option key={page.path} value={page.path}>
                {page.title}
              </option>
            ))}
          </optgroup>
        ))}
        {TYPES.map((type) => {
          const some = items?.filter((item) => item.type === type) ?? []
          return (
            some.length > 0 && (
              <optgroup key={type} label={type === 'page' ? 'Your own pages, such as the Constitution' : TYPE_NAMES[type].many}>
                {some.map((item) => (
                  <option key={item.id} value={pathOf(item)}>
                    {item.title}
                  </option>
                ))}
              </optgroup>
            )
          )
        })}
        <option value={ELSEWHERE}>Another address</option>
      </Select>
      {elsewhere && (
        <Input
          label="Address"
          aria-label={`Address: ${label.toLowerCase()}`}
          inputMode="url"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="https://"
          value={value}
          onChange={(event) => {
            setTyping(true)
            onChange(event.target.value)
          }}
          hint={warning || hint || 'A full address that starts with https://, or a part of this site such as /join.'}
          error={error}
        />
      )}
    </div>
  )
}
