import type { ReactNode } from 'react'
import type { AdminSettings } from '../../lib/types'
import { FeatureFields } from './featureFields'
import { AboutFields } from './aboutFields'
import { HomeSectionsFields, RhythmFields, SymbolFields } from './homeFields'
import { BrandFields, HeroFields, NavigationFields, NoticeFields } from './lookFields'
import { PictureFields } from './pictureFields'
import { NotificationFields, SeoFields } from './reachFields'
import type { FormKey, FormOf } from './SectionForm'
import { ThemeFields } from './themeFields'
import { ContactFields, JoinFields, SocialFields } from './wordFields'

export type SectionKey = keyof AdminSettings

interface Described<K extends SectionKey> {
  name: K
  title: string
  description: string
  sitePath?: string
}
export interface FieldsSection<K extends FormKey> extends Described<K> {
  fields: (form: FormOf<K>) => ReactNode
}
export type Section = FieldsSection<FormKey> | Described<'words' | 'messages'>

/** Checks each entry against its own section, then lets them share one list. */
const section = <K extends FormKey>(entry: FieldsSection<K>) => entry as unknown as FieldsSection<FormKey>

export const GROUPS: { heading: string; sections: Section[] }[] = [
  {
    heading: 'Look',
    sections: [
      section({ name: 'brand', title: 'Brand', description: 'The name, motto and logo people see on every page.', sitePath: '/', fields: (form) => <BrandFields form={form} /> }),
      section({ name: 'theme', title: 'Colours and fonts', description: 'The colours and typefaces of the whole site, in light and dark.', sitePath: '/', fields: (form) => <ThemeFields form={form} /> }),
      section({ name: 'pictures', title: 'Pictures', description: 'The artwork that belongs to the pages themselves. Pictures of single programmes, publications and library items are under Content.', sitePath: '/about', fields: (form) => <PictureFields form={form} /> }),
      section({ name: 'features', title: 'Effects and features', description: 'Switch parts of the site on or off. Nothing is deleted.', sitePath: '/', fields: (form) => <FeatureFields form={form} /> }),
    ],
  },
  {
    heading: 'Home page',
    sections: [
      section({ name: 'hero', title: 'Home opening', description: 'The first thing people see on the home page.', sitePath: '/', fields: (form) => <HeroFields form={form} /> }),
      section({ name: 'sections', title: 'Home sections', description: 'The order of the home page from top to bottom. Switch off a part to hide it. Nothing is deleted.', sitePath: '/', fields: (form) => <HomeSectionsFields form={form} /> }),
      section({ name: 'rhythm', title: 'Annual rhythm', description: 'The four quarters of the year on the home page, and which one is under way now.', sitePath: '/', fields: (form) => <RhythmFields form={form} /> }),
      section({ name: 'symbol', title: 'Our symbol', description: 'The emblem section of the home page: the institution’s symbol, with a short text.', sitePath: '/', fields: (form) => <SymbolFields form={form} /> }),
    ],
  },
  {
    heading: 'Pages and words',
    sections: [
      { name: 'words', title: 'Site wording', description: 'Every heading, label, button and small sentence on the site. Look for the one you want, or go page by page.' },
      section({ name: 'story', title: 'About page', description: 'The mandate, the shift we make, the structure, the leadership pipeline, the safeguards and the leadership, in the order the page shows them.', sitePath: '/about', fields: (form) => <AboutFields form={form} /> }),
      section({ name: 'join', title: 'Join page', description: 'The words above the form, the four pathways, and the notices. The form’s labels and button are under Site wording.', sitePath: '/join', fields: (form) => <JoinFields form={form} /> }),
      section({ name: 'navigation', title: 'Navigation', description: 'The menu at the top of every page, in this order. A link can go to any section of the site or any published page, such as the Constitution.', sitePath: '/', fields: (form) => <NavigationFields form={form} /> }),
      section({ name: 'notice', title: 'Sample notice', description: 'Tells visitors that some entries are samples. Switch it off once the real content is in.', sitePath: '/', fields: (form) => <NoticeFields form={form} /> }),
    ],
  },
  {
    heading: 'Reach',
    sections: [
      section({ name: 'contact', title: 'Contact details', description: 'Shown on the join page and in the footer. Anything left empty stays hidden.', sitePath: '/join', fields: (form) => <ContactFields form={form} /> }),
      section({ name: 'social', title: 'Social links', description: 'Links to your accounts, shown in the footer and on the join page.', sitePath: '/', fields: (form) => <SocialFields form={form} /> }),
      section({ name: 'seo', title: 'Search and sharing', description: 'What search engines and messaging apps show for each page.', sitePath: '/', fields: (form) => <SeoFields form={form} /> }),
    ],
  },
  {
    heading: 'Messages',
    sections: [
      section({ name: 'notifications', title: 'Notifications', description: 'Which emails and texts the site sends by itself. What they say is under Automatic messages.', fields: (form) => <NotificationFields form={form} /> }),
      { name: 'messages', title: 'Automatic messages', description: 'What those emails and texts say. The sample shows how a message will look.' },
    ],
  },
]

export const SECTIONS = GROUPS.flatMap(({ sections }) => sections)
