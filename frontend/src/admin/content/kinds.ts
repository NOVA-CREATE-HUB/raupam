import {
  BookOpen,
  CalendarRange,
  Coins,
  Columns3,
  Cog,
  FileText,
  Flame,
  GraduationCap,
  Layers,
  Library,
  MapPin,
  Megaphone,
  Newspaper,
  type LucideIcon,
} from 'lucide-react'
import { KINDS, OWN_PAGE, PILLAR_LINKED, type DetailsByKind, type Kind } from '../../../../backend/src/shared/kinds'

/** What the editor shows for each kind of content, and how the CMS names and groups it. */
export interface KindSetup {
  icon: LucideIcon
  /** One line under the list's heading. */
  description: string
  /** The rich text body. Pages always have it; short kinds leave it out. */
  body: false | { label: string; hint?: string }
  /** What the summary is called here. Short kinds use it as their description. */
  summary: { label: string; hint: string }
  image: boolean
  /** A video or document shown with the text, or for a canon entry its PDF. */
  media: false | 'video-document' | 'pdf'
  /** Categories and tags. */
  terms: boolean
  /** Can be marked to come first in its list. Publications are listed by date and have the flagship instead. */
  featured: boolean
  /** Listed by sort_order, which the list can change; pillars go by their number and publications by their date instead. */
  ordered: boolean
}

const SHORT = { label: 'Description', hint: 'A few sentences. This is what the site shows.' }
const SUMMARY = { label: 'Summary', hint: 'One or two sentences, shown in lists and when the link is shared' }

export const SETUP: Record<Kind, KindSetup> = {
  page: {
    icon: FileText,
    description: 'Pages of their own, such as the Constitution or the privacy page. Link them from Settings, Navigation.',
    body: { label: 'Body' },
    summary: SUMMARY,
    image: true,
    media: 'video-document',
    terms: true,
    featured: false,
    ordered: false,
  },
  initiative: {
    icon: Megaphone,
    description: 'Programmes, each under one of the 12 pillars, at a chapter level.',
    body: { label: 'Body' },
    summary: SUMMARY,
    image: true,
    media: 'video-document',
    terms: false,
    featured: true,
    ordered: true,
  },
  story: {
    icon: Newspaper,
    description: 'Position papers, annual reports, policy blueprints, congress news and notes. One can be the flagship.',
    body: { label: 'Body' },
    summary: SUMMARY,
    image: true,
    media: 'video-document',
    terms: true,
    featured: false,
    ordered: false,
  },
  gallery: {
    icon: Library,
    description: 'Films and podcasts, field photography and the mural, each in its own tab of the Library.',
    body: { label: 'Notes', hint: 'Shown on the item’s own page' },
    summary: SUMMARY,
    image: true,
    media: 'video-document',
    terms: true,
    featured: true,
    ordered: true,
  },
  canon: {
    icon: BookOpen,
    description: 'The Canon Library: one entry per area of the core curriculum, each able to hold a PDF.',
    body: false,
    summary: SHORT,
    image: false,
    media: 'pdf',
    terms: false,
    featured: false,
    ordered: true,
  },
  pillar: {
    icon: Columns3,
    description: 'The 12 foundational pillars. Each has its own page, listing its programmes and publications.',
    body: { label: 'More about this pillar', hint: 'Optional. Shown on the pillar’s page under its mission.' },
    summary: { label: 'Summary', hint: 'One sentence for the pillars on the home page. Leave it empty to use the mission.' },
    image: true,
    media: false,
    terms: false,
    featured: false,
    ordered: false,
  },
  engine: {
    icon: Cog,
    description: 'The three production engines, shown as a loop on the home page and on Our work.',
    body: false,
    summary: { label: 'Summary', hint: 'Optional. Shown under the purpose when it says something else.' },
    image: false,
    media: false,
    terms: false,
    featured: false,
    ordered: true,
  },
  economic_layer: {
    icon: Coins,
    description: 'The layers of the economic engine, on the Economic engine tab of Our work.',
    body: false,
    summary: SHORT,
    image: false,
    media: false,
    terms: false,
    featured: false,
    ordered: true,
  },
  decade: {
    icon: CalendarRange,
    description: 'Sector priorities by decade, on the Economic engine tab of Our work.',
    body: false,
    summary: { label: 'Summary', hint: 'Optional. A sentence about this decade.' },
    image: false,
    media: false,
    terms: false,
    featured: false,
    ordered: true,
  },
  module: {
    icon: GraduationCap,
    description: 'The training modules every member completes, on the Training tab of Our work.',
    body: false,
    summary: { label: 'Summary', hint: 'Optional. One sentence.' },
    image: false,
    media: false,
    terms: false,
    featured: false,
    ordered: true,
  },
  ritual: {
    icon: Flame,
    description: 'Rituals and culture, on their tab of Our work.',
    body: false,
    summary: SHORT,
    image: false,
    media: false,
    terms: false,
    featured: false,
    ordered: true,
  },
  chapter: {
    icon: MapPin,
    description: 'National, campus and high-school chapters. Published ones appear in the chapter finder on the join page.',
    body: false,
    summary: { label: 'Summary', hint: 'Optional. A line about the chapter.' },
    image: false,
    media: false,
    terms: false,
    featured: false,
    ordered: true,
  },
}

/** How the menu groups the kinds. Every kind is in exactly one group. */
export const KIND_GROUPS: { heading: string; kinds: Kind[] }[] = [
  { heading: 'Publish', kinds: ['page', 'initiative', 'story', 'gallery', 'canon', 'chapter'] },
  { heading: 'Our work', kinds: ['pillar', 'engine', 'economic_layer', 'decade', 'module', 'ritual'] },
]

export const ALL_CONTENT_ICON = Layers

export const kindName = (type: Kind) => KINDS[type]
export const hasOwnPage = (type: Kind) => OWN_PAGE.includes(type)
export const linksPillar = (type: Kind) => PILLAR_LINKED.includes(type)

/** What a new item of each kind starts with. */
export function blankDetails<K extends Kind>(type: K): DetailsByKind[K]
export function blankDetails(type: Kind): Record<string, unknown> {
  switch (type) {
    case 'initiative':
      return { level: '' }
    case 'story':
      return { kind: 'note', flagship: false }
    case 'gallery':
      return { collection: 'mural' }
    case 'pillar':
      return { number: 0, mission: '', structures: [], deployment: '', metric: '' }
    case 'engine':
      return { purpose: '', institutions: [], outputs: [], metric: '' }
    case 'decade':
      return { decade: '', sectors: [] }
    case 'module':
      return { purpose: '', contents: [] }
    case 'chapter':
      return { level: 'national', country: '', contact_email: '' }
    default:
      return {}
  }
}

/** The stored details with every field of the kind present, so the form always has something to show. */
export const fullDetails = (type: Kind, stored: object | undefined): Record<string, unknown> => ({ ...blankDetails(type), ...(stored ?? {}) })
