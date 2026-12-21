import { Link } from 'react-router-dom'
import { ButtonLink } from '../components/ui/Button'
import { ParticlePortrait } from '../effects/ParticlePortrait'
import { Spotlight } from '../effects/Spotlight'
import { useSettings, useWords } from '../lib/settings'
import { usePageMeta } from '../lib/usePageMeta'
import { Leadership, Mandate, Pipeline, Safeguards, Shift, Structure } from './about/AboutParts'
import { usePictureRatio } from './GalleryImages'

/** The About page: the mandate, how RAU-PAM is built and who leads it, all from Settings > About. */
export default function AboutPage() {
  const { story, pictures, brand } = useSettings().settings
  const words = useWords()
  usePageMeta(words('about.title'), words('about.description'))
  const lampRatio = usePictureRatio(pictures.lamp_url, 1600 / 1097, [1, 2.4])
  const closing = words('about.closing_text')

  const parts = [
    { id: 'mandate', title: words('about.mandate_heading'), shown: Boolean(story.intro || story.roles.length || words('about.constitution_link')) },
    { id: 'shift', title: words('about.shift_heading'), shown: story.shift.length > 0 },
    { id: 'structure', title: words('about.structure_heading'), shown: story.structure.length > 0 },
    { id: 'pipeline', title: words('about.pipeline_heading'), shown: story.pipeline.length > 0 },
    { id: 'safeguards', title: words('about.safeguards_heading'), shown: story.safeguards.length > 0 },
    { id: 'leadership', title: words('about.leadership_heading'), shown: story.leadership.length > 0 },
  ].filter(({ shown }) => shown)

  return (
    <>
      <section className="frame grid max-w-none items-center gap-y-8 pt-10 pb-14 lg:min-h-[calc(100svh-4.5rem)] lg:grid-cols-12 lg:gap-x-10 lg:py-12">
        <div className="lg:col-span-6">
          <p className="text-sm font-semibold text-muted">{brand.full_name}</p>
          <h1 className="mt-4 text-[clamp(3rem,6.4vw,10rem)] leading-[0.92] tracking-[-0.03em]">{story.heading}</h1>
          {parts.length > 1 && (
            <nav aria-label={words('about.contents_label')} className="mt-10 border-t pt-4">
              <ul className="flex flex-wrap gap-x-6">
                {parts.map(({ id, title }) => (
                  <li key={id}>
                    <Link to={`#${id}`} className="inline-flex min-h-11 items-center text-sm font-semibold underline decoration-transparent underline-offset-8 transition-colors duration-300 hover:decoration-accent">
                      {title}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </div>
        <ParticlePortrait src={pictures.portrait_url || '/images/derived/emblem-960.webp'} darkSrc={pictures.portrait_url ? undefined : '/images/derived/emblem-inverse-960.webp'} alt={pictures.portrait_alt} className="w-full max-lg:row-start-1 max-lg:mx-auto max-lg:max-w-md lg:col-span-6" />
      </section>

      <Mandate story={story} />
      <Shift shift={story.shift} />
      <Structure structure={story.structure} />
      <Pipeline pipeline={story.pipeline} supports={story.supports} />
      <Safeguards safeguards={story.safeguards} />
      <Leadership leadership={story.leadership} />

      <Spotlight
        image={pictures.lamp_url || '/images/derived/mural-1600.webp'}
        srcSet={pictures.lamp_url ? undefined : '/images/derived/mural-640.webp 640w, /images/derived/mural-1024.webp 1024w, /images/derived/mural-1600.webp 1600w'}
        width={Math.round(lampRatio * 1000)}
        height={1000}
        sizes="(min-width: 1024px) 70vw, 100vw"
        alt={pictures.lamp_alt}
      >
        <h2 className="text-[clamp(2.75rem,4.6vw,6rem)] wrap-anywhere">{words('about.closing_heading')}</h2>
        {closing && <p className="mt-6 max-w-sm text-lg">{closing}</p>}
        <div className="mt-8">
          <ButtonLink to="/join?path=chapter">{words('about.closing_button')}</ButtonLink>
        </div>
      </Spotlight>
    </>
  )
}
