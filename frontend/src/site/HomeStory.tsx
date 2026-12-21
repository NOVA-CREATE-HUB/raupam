import { Markdown } from '../components/Markdown'
import { Reveal } from '../components/Reveal'
import { useSettings, useWords } from '../lib/settings'
import { Emblem, LockupLettering } from './Logo'
import { SiteTextLink } from './SiteTextLink'

/** The supplied emblem and lettering set side by side as in the full logo, with the opening of the story under the name. */
export function HomeStory() {
  const { story, brand } = useSettings().settings
  const words = useWords()
  const opening = story.body.split(/\n{2,}/).slice(0, 2).join('\n\n')

  return (
    <section data-part="story" aria-labelledby="story-title" className="py-20 lg:py-36">
      <div className="frame grid max-w-none gap-y-12 lg:grid-cols-12 lg:gap-x-10 lg:gap-y-20">
        <Reveal className="lg:col-span-3 lg:self-center">
          <Emblem width={960} className="max-w-96 dark:p-[12%] lg:dark:p-[8%]" alt={`The ${brand.name} emblem: two figures clasp hands over a map of Africa, inside a heart of woven cloth.`} />
        </Reveal>
        <Reveal className="lg:col-span-9 lg:self-center">
          <LockupLettering className="w-full max-w-[110rem]" />
        </Reveal>
        <Reveal className="lg:col-span-4 lg:col-start-4">
          <h2 id="story-title" className="text-[clamp(2.4rem,4vw,5.5rem)]">
            {story.heading}
          </h2>
        </Reveal>
        <Reveal className="lg:col-span-5" delay={0.1}>
          <Markdown className="max-w-[36rem] text-lg">{opening}</Markdown>
          <SiteTextLink to="/story" className="mt-6">
            {words('home.story_link')}
          </SiteTextLink>
        </Reveal>
      </div>
    </section>
  )
}
