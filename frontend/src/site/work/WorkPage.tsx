import { useLocation, useSearchParams } from 'react-router-dom'
import { useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import { usePageMeta } from '../../lib/usePageMeta'
import { partOf } from '../../lib/useScroll'
import { SectionHead } from '../SectionParts'
import { useKind, usePillars } from './data'
import { Tabs, TabPanel, type Tab } from './Tabs'
import { EconomyPanel, isEconomic } from './WorkEconomy'
import { PillarsPanel } from './WorkPillars'
import { RitualsPanel } from './WorkRituals'
import { TrainingPanel } from './WorkTraining'

const TABS = ['pillars', 'economy', 'training', 'rituals'] as const
type WorkTab = (typeof TABS)[number]
const isTab = (value: string | null): value is WorkTab => TABS.includes(value as WorkTab)

/** `at` holds one tab open whatever the address says, for the CMS preview. */
export default function WorkPage({ at }: { at?: WorkTab }) {
  const words = useWords()
  usePageMeta(words('work.title'), words('work.description'))
  const [params] = useSearchParams()
  const { hash } = useLocation()

  // All four are asked for at once: they are small, and a tab then opens without waiting.
  const pillars = usePillars()
  const engines = useKind('engine')
  const layers = useKind('economic_layer')
  const decades = useKind('decade')
  const modules = useKind('module')
  const rituals = useKind('ritual')

  // An address such as /work#seed-sovereignty names an entry, not a tab; open the tab that holds it.
  const slug = partOf(hash)
  const has = (items: ContentItem[]) => Boolean(slug) && items.some((item) => item.slug === slug)
  const holder: WorkTab | undefined = has(pillars.items)
    ? 'pillars'
    : has(layers.items) || has(decades.items) || has(engines.items.filter(isEconomic))
      ? 'economy'
      : has(modules.items) || has(engines.items)
        ? 'training'
        : has(rituals.items)
          ? 'rituals'
          : undefined
  const asked = params.get('tab')
  const current: WorkTab = at ?? (isTab(asked) ? asked : (holder ?? 'pillars'))

  const tabs: Tab<WorkTab>[] = TABS.map((key) => ({ key, label: words(`work.tab_${key}`), href: `/work?tab=${key}` }))

  return (
    <div className="pb-24 md:pb-36">
      <SectionHead title={words('work.title')}>{words('work.intro')}</SectionHead>
      <Tabs id="work" label={words('work.tabs_label')} tabs={tabs} current={current} />
      <TabPanel id="work" current={current}>
        <div className="pt-12 md:pt-20">
          {current === 'pillars' && <PillarsPanel list={pillars} />}
          {current === 'economy' && <EconomyPanel engines={engines} layers={layers} decades={decades} />}
          {current === 'training' && <TrainingPanel modules={modules} engines={engines} />}
          {current === 'rituals' && <RitualsPanel list={rituals} />}
        </div>
      </TabPanel>
    </div>
  )
}
