import type { ReactNode } from 'react'
import type { AdminSettings } from '../../lib/types'
import { FeatureFields } from './featureFields'
import { HomeSectionsFields } from './homeFields'
import { BrandFields, HeroFields, NavigationFields, NoticeFields } from './lookFields'
import { PictureFields } from './pictureFields'
import { NotificationFields, SeoFields } from './reachFields'
import type { FormKey, FormOf } from './SectionForm'
import { ThemeFields } from './themeFields'
import { ContactFields, JoinFields, SocialFields, StoryFields } from './wordFields'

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
      section({ name: 'brand', title: 'Brand', description: 'The name, logo and look people see on every page.', sitePath: '/', fields: (form) => <BrandFields form={form} /> }),
      section({ name: 'theme', title: 'Colours and fonts', description: 'The colours and typefaces of the whole site, in light and dark.', sitePath: '/', fields: (form) => <ThemeFields form={form} /> }),
      section({ name: 'pictures', title: 'Pictures', description: 'The artwork that belongs to the pages themselves. Pictures of single initiatives and updates are under Content.', sitePath: '/story', fields: (form) => <PictureFields form={form} /> }),
      section({ name: 'features', title: 'Effects and features', description: 'Switch parts of the site on or off. Nothing is deleted.', sitePath: '/', fields: (form) => <FeatureFields form={form} /> }),
    ],
  },
  {
    heading: 'Home page',
    sections: [
      section({ name: 'hero', title: 'Home opening', description: 'The first thing people see on the home page.', sitePath: '/', fields: (form) => <HeroFields form={form} /> }),
      section({ name: 'sections', title: 'Home sections', description: 'The order of the home page from top to bottom. Switch off a part to hide it. Nothing is deleted.', sitePath: '/', fields: (form) => <HomeSectionsFields form={form} /> }),
    ],
  },
  {
    heading: 'Pages and words',
    sections: [
      { name: 'words', title: 'Site wording', description: 'Every heading, label, button and small sentence on the site. Look for the one you want, or go page by page.' },
      section({ name: 'story', title: 'Story and leadership', description: 'The story page: who you are, what you are for, and who leads.', sitePath: '/story', fields: (form) => <StoryFields form={form} /> }),
      section({ name: 'join', title: 'Join form', description: 'The words above the form, and what people can write about. Its labels and button are under Site wording.', sitePath: '/join', fields: (form) => <JoinFields form={form} /> }),
      section({ name: 'navigation', title: 'Navigation', description: 'The menu at the top of every page, in this order.', sitePath: '/', fields: (form) => <NavigationFields form={form} /> }),
      section({ name: 'notice', title: 'Sample notice', description: 'Tells visitors that some entries are samples. Switch it off once the real content is in.', sitePath: '/', fields: (form) => <NoticeFields form={form} /> }),
    ],
  },
  {
    heading: 'Reach',
    sections: [
      section({ name: 'contact', title: 'Contact details', description: 'Shown on the join page and in the footer. Anything left empty stays hidden.', sitePath: '/join', fields: (form) => <ContactFields form={form} /> }),
      section({ name: 'social', title: 'Social links', description: 'Links to your accounts, shown in the footer.', sitePath: '/', fields: (form) => <SocialFields form={form} /> }),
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
