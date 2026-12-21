import { Markdown } from '../components/Markdown'
import { Reveal } from '../components/Reveal'
import { ButtonLink } from '../components/ui/Button'
import { ParticlePortrait } from '../effects/ParticlePortrait'
import { Spotlight } from '../effects/Spotlight'
import { useSettings, useWords } from '../lib/settings'
import type { Leader } from '../lib/types'
import { usePageMeta } from '../lib/usePageMeta'
import { usePictureRatio } from './GalleryImages'

export default function StoryPage() {
  const { story, navigation, pictures } = useSettings().settings
  const words = useWords()
  usePageMeta(words('story.title'), story.heading)
  const lampRatio = usePictureRatio(pictures.lamp_url, 1600 / 1097, [1, 2.4])
  const principles = [
    { title: words('story.mission_heading'), body: story.mission },
    { title: words('story.vision_heading'), body: story.vision },
  ].filter(({ body }) => body)

  return (
    <>
      <section className="frame grid max-w-none items-center gap-y-6 pt-10 lg:min-h-[calc(100svh-4.5rem)] lg:grid-cols-12 lg:gap-x-10 lg:py-10">
        <h1 className="text-[clamp(3rem,7.2vw,13rem)] leading-[0.92] tracking-[-0.03em] lg:col-span-6">{story.heading}</h1>
        <ParticlePortrait src={pictures.portrait_url || '/images/derived/emblem-960.webp'} alt={pictures.portrait_alt} className="w-full lg:col-span-6" />
      </section>

      {/* The two figures face each other across the words. Without room for that, the clasped hands stand above them. */}
      <section className="frame grid max-w-none items-center gap-y-12 py-20 lg:py-36 xl:grid-cols-[3fr_6fr_3fr] xl:gap-x-[5vw]">
        <img src={pictures.story_hands_url || '/images/derived/detail-hands.webp'} alt={pictures.story_hands_alt} width={840} height={420} loading="lazy" className="mx-auto aspect-2/1 w-full max-w-[52rem] object-cover xl:hidden" />
        <img src={pictures.story_left_url || '/images/derived/detail-figure-left.webp'} alt={pictures.story_left_alt} width={600} height={840} loading="lazy" className="hidden aspect-5/7 w-full object-cover xl:row-start-1 xl:block" />
        <img src={pictures.story_right_url || '/images/derived/detail-figure-right.webp'} alt={pictures.story_right_alt} width={600} height={840} loading="lazy" className="hidden aspect-5/7 w-full object-cover xl:col-start-3 xl:row-start-1 xl:block" />
        <Markdown className="mx-auto max-w-[38rem] text-lg leading-[1.75] xl:col-start-2 xl:row-start-1 [&>p:first-child]:font-display [&>p:first-child]:text-[clamp(1.9rem,3vw,2.9rem)] [&>p:first-child]:leading-[1.18]">
          {story.body}
        </Markdown>
      </section>

      {principles.length > 0 && (
        <section aria-label="Mission and vision" className="frame grid border-y lg:grid-cols-2">
          {principles.map(({ title, body }, index) => (
            <Reveal key={title} className={`py-14 lg:py-24 ${index ? 'border-t lg:border-t-0 lg:border-l lg:pl-14' : 'lg:pr-14'}`}>
              <h2 className="text-5xl">{title}</h2>
              <Markdown className="mt-6 max-w-xl text-lg">{body}</Markdown>
            </Reveal>
          ))}
        </section>
      )}

      {story.leadership.length > 0 && (
        <section aria-labelledby="people-title" className="frame py-20 lg:py-36">
          <h2 id="people-title" className="text-[clamp(2.75rem,6vw,6.5rem)]">
            {words('story.people_heading')}
          </h2>
          <ul className="mt-12 border-b">
            {story.leadership.map((leader) => (
              <li key={leader.name + leader.role} className="border-t">
                <Person leader={leader} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <Spotlight
        image={pictures.lamp_url || '/images/derived/mural-1600.webp'}
        srcSet={pictures.lamp_url ? undefined : '/images/derived/mural-640.webp 640w, /images/derived/mural-1024.webp 1024w, /images/derived/mural-1600.webp 1600w'}
        width={Math.round(lampRatio * 1000)}
        height={1000}
        sizes="(min-width: 1024px) 70vw, 100vw"
        alt={pictures.lamp_alt}
      >
        <h2 className="text-[clamp(2.75rem,4.6vw,6rem)] wrap-anywhere">{words('story.lamp_heading')}</h2>
        {words('story.lamp_text') && <p className="mt-6 max-w-sm text-lg">{words('story.lamp_text')}</p>}
        <div className="mt-8">
          <ButtonLink to={navigation.cta_href}>{navigation.cta_label}</ButtonLink>
        </div>
      </Spotlight>
    </>
  )
}

function Person({ leader: { name, role, bio, image_url } }: { leader: Leader }) {
  return (
    <div className="grid gap-6 py-10 md:grid-cols-[12rem_1fr_1.4fr] md:gap-10">
      {image_url ? <img src={image_url} alt={name} loading="lazy" className="aspect-[4/5] w-48 object-cover md:w-full" /> : <span className="hidden md:block" />}
      <div>
        <h3 className="text-4xl">{name}</h3>
        {role && <p className="mt-2 text-muted">{role}</p>}
      </div>
      {bio && <p className="max-w-xl whitespace-pre-line">{bio}</p>}
    </div>
  )
}
