/**
 * The mandate's own content, from the fix brief's Appendix A (the preamble, verbatim) and Appendix B
 * (the mandate document). Shared by the seed for a fresh database and by scripts/mandate.ts, which
 * brings an existing database to the same state. Nothing here is invented: where the documents say
 * nothing, a field is left blank, and programmes and publications RAU-PAM has yet to confirm are
 * marked as samples.
 *
 * Public wording follows the preamble's tone (brief rule 7): pillar 3's mission and pillar 4's metric
 * are reworded only to avoid the words the brief rules out; structures and metrics are as listed.
 */
import { slugify } from '../services/slug.js'
import type { PillarDetails } from '../shared/kinds.js'
import type { ContentItem } from './types.js'

export type MandateSeed = Partial<ContentItem> &
  Pick<ContentItem, 'slug' | 'type' | 'title'> & {
    /** For programmes and publications: the number of the pillar they belong to. */
    pillar?: number
  }

// ------------------------------------------------------------------ older sample items

/** Old sample items that leave the public site. They are archived, never deleted, so they can be restored. */
export const ARCHIVED_SLUGS = [
  'two-chairs',
  'strip-by-strip',
  'the-other-side-of-the-map',
  'open-table',
  'one-song-each',
  'walk-to-the-wall',
  'host-two-chairs',
] as const

/** The emblem notes stay as they are, as publications of the type "Note". The one in review stays in review. */
export const NOTE_SLUGS = ['reading-the-emblem', 'why-a-wall', 'a-note-on-the-colours', 'the-left-hand-washes-the-right'] as const

/** The seven gallery items become the Library's mural collection. */
export const MURAL_SLUGS = [
  'the-whole-wall',
  'one-grip',
  'over-and-under',
  'facing-across',
  'where-the-strips-meet',
  'paint-and-brick',
  'no-borders-drawn',
] as const

/** Descriptions that named the union by the mural's lettering: [old, new]. Only changed while still the old text. */
export const RENAMED_ALT: Record<string, [from: string, to: string]> = {
  'the-whole-wall': [
    'The full mural: two silhouetted figures clasp hands inside a kente heart, above the words African Union, Unity in Love.',
    'The full mural of the Real African Union: two silhouetted figures clasp hands inside a kente heart.',
  ],
}

/** The same, for the artwork in the media library, by its stored path. */
export const RENAMED_MEDIA_ALT: Record<string, [from: string, to: string]> = {
  'supplied/mural-1600.webp': [
    'Two silhouetted figures clasp hands inside a kente heart, above the words African Union, Unity in Love.',
    'The mural of the Real African Union: two silhouetted figures clasp hands inside a kente heart.',
  ],
}

// ------------------------------------------------------------------ B.2 the 12 pillars

const PILLARS: [name: string, details: Omit<PillarDetails, 'number'>][] = [
  ['Political Leadership & Statecraft', {
    mission: 'Competent, disciplined, aligned public office holders',
    structures: ['School of Governance & Public Leadership', 'Pan-African Campaign & Elections Institute', 'Legislative Drafting Lab', 'Diplomatic Simulation Center'],
    deployment: '',
    metric: 'Trained officials in public office',
  }],
  ['Economic & Industrial Sovereignty', {
    mission: 'Move members from job seekers to asset owners',
    structures: ['Pan-African Cooperative Investment Fund', 'Venture Studio', 'Industrialization Policy Lab', 'SME Scale Platform'],
    deployment: '',
    metric: 'Industries owned, not business plans written',
  }],
  ['Food & Land Systems', {
    mission: 'Food security as the base of stability and independence',
    structures: ['Regenerative Agriculture Labs', 'Seed Sovereignty Bank', 'Agro-Logistics & Storage Systems', 'Climate Intelligence Unit'],
    deployment: 'Youth: university demonstration farms, high-school food security brigades',
    metric: 'Communities that can feed themselves year-round',
  }],
  ['Technology & Data Sovereignty', {
    mission: 'African infrastructure for African data',
    structures: ['Pan-African Cloud & Data Center Initiative', 'AI & Robotics Labs', 'Open-Source African Software Movement', 'Drone & Geospatial Unit'],
    deployment: 'Frontier: semiconductor policy research, African-language LLM datasets',
    metric: 'Data stored on African soil, under African law',
  }],
  ['Knowledge, Research & Curriculum', {
    mission: 'Shape the syllabus that forms future leaders',
    structures: ['RAU-PAM Open University', 'Policy Think Tank', 'Academic Journal', 'Metrics & Foresight Lab'],
    deployment: '',
    metric: 'Curriculum adopted by schools, universities or RAU-PAM institutions',
  }],
  ['Culture, Media & Narrative Power', {
    mission: 'End imported identity',
    structures: ['Film & Documentary Studio', 'Pan-African Streaming Platform', 'Fashion & Design Incubator', 'Language Preservation & Promotion Program'],
    deployment: '',
    metric: 'Cultural products consumed at continental scale',
  }],
  ['Legal & Governance Architecture', {
    mission: 'Design the legal future ahead of politics',
    structures: ['Model Law Drafting Unit', 'Trade & Integration Law Center', 'Constitutional Research Hub'],
    deployment: '',
    metric: 'Model policies adopted by governments',
  }],
  ['Security & Strategic Studies', {
    mission: 'Understand power, conflict and geopolitics',
    structures: ['Center for Strategic & Defense Studies', 'Cybersecurity Academy', 'Conflict Mediation Corps', 'Intelligence Literacy Program'],
    deployment: '',
    metric: 'Experts advising real security and peace processes',
  }],
  ['Health & Bio-Sovereignty', {
    mission: 'Medical independence',
    structures: ['Pharmaceutical manufacturing partnerships', 'Public health data systems', 'Biotech research pipeline'],
    deployment: '',
    metric: 'Locally produced essential medicines',
  }],
  ['Infrastructure, Energy & Urban Systems', {
    mission: 'Design the physical skeleton of the future',
    structures: ['Smart Cities Lab', 'Pan-African Transport Corridor Research', 'Renewable Energy Deployment Programs'],
    deployment: '',
    metric: 'Designed infrastructure projects implemented',
  }],
  ['Diaspora Mobilization & Global Lobby', {
    mission: 'Coordinate the diaspora’s capital and influence',
    structures: ['Diaspora Capital Network', 'Global Policy Advocacy Offices', 'Talent Circulation Program'],
    deployment: '',
    metric: 'Diaspora investment into aligned industries',
  }],
  ['Ethics, Spirituality & Civilizational Values', {
    mission: 'Leaders who cannot be bought',
    structures: ['Code of Honor & Oath System', 'Service Year Program', 'Communal Labour Corps', 'Character & Discipline Institute'],
    deployment: '',
    metric: 'Reputation for incorruptibility',
  }],
]

const pillarName = (number: number) => `Pillar ${number}, ${PILLARS[number - 1]![0]}`

const pillars: MandateSeed[] = PILLARS.map(([title, details], i) => ({
  slug: slugify(title),
  type: 'pillar',
  title,
  summary: details.mission,
  details: { number: i + 1, ...details },
  sort_order: i + 1,
}))

// ------------------------------------------------------------------ B.1 the three engines

const ENGINES: [slug: string, title: string, details: Record<string, string | string[]>][] = [
  ['ideology-production', 'Ideology production', {
    purpose: 'A shared intellectual foundation so members across countries think in the same strategic language',
    institutions: ['Pan-African School of Thought', 'Policy & Civilization Research Institute', 'Pan-African Canon Library'],
    outputs: ['Core curriculum', 'Monthly position papers', 'Annual State of Africa Report', 'Model continental policy blueprints', 'Documentaries, podcasts, journals'],
    metric: 'Members entering government speak the same policy language',
  }],
  ['institution-production', 'Institution production', {
    purpose: 'Structures that outlive the founders',
    institutions: ['Leadership Academy', 'School of Governance & Statecraft', 'Pan-African Campaign Institute', 'Continental Debate League', 'Community Transformation Corps'],
    outputs: ['Model: Study → Serve → Build → Lead → Teach'],
    metric: 'Trained members in parliament, cabinet, AU bodies, city governments and trade teams',
  }],
  ['economic-production', 'Economic production', {
    purpose: 'Internal funding, so that no external donor edits the ideology',
    institutions: ['Pan-African Cooperative Fund', 'Venture Studio', 'Talent Export Platform', 'Events & Media Economy'],
    outputs: ['Long-term: RAU-PAM Sovereign Development Fund'],
    metric: 'Share of annual budget generated internally',
  }],
]

const engines: MandateSeed[] = ENGINES.map(([slug, title, details], i) => ({
  slug, type: 'engine', title, summary: String(details.purpose), details, sort_order: i + 1,
}))

// ------------------------------------------------------------------ B.5 economic layers

const layers: MandateSeed[] = [
  ['Mass participation base', 'Member contributions to a Pan-African Cooperative Financial System: ownership, not donations.'],
  ['Venture studio', 'Companies in agro-processing and storage, logistics, data infrastructure, local manufacturing, climate technology, health production and AI systems.'],
  ['Talent export and service economy', 'Members placed in global contracts, with a share flowing back.'],
  ['Intellectual property economy', 'Executive education, policy advisory, conferences, publishing and media.'],
  ['Sovereign Development Fund', 'Long-term capital for strategic industries and infrastructure.'],
].map(([title, summary], i) => ({ slug: `economic-layer-${slugify(title!)}`, type: 'economic_layer', title: title!, summary, sort_order: i + 1 }))

// ------------------------------------------------------------------ B.6 sector priorities by decade

const DECADES: [decade: string, sectors: string[]][] = [
  ['First decade', ['Food systems', 'Digital services', 'Leadership education']],
  ['Second decade', ['Manufacturing clusters', 'Pharmaceutical production', 'Data centres']],
  ['Third decade', ['Advanced infrastructure', 'Continental logistics', 'High technology']],
]

const decades: MandateSeed[] = DECADES.map(([decade, sectors], i) => ({
  slug: `sector-priorities-${slugify(decade)}`,
  type: 'decade',
  title: [sectors[0], ...sectors.slice(1).map((sector) => sector.toLowerCase())].join(', '),
  details: { decade, sectors },
  sort_order: i + 1,
}))

// ------------------------------------------------------------------ B.7 training modules

const MODULES: [title: string, contents: string[]][] = [
  ['Ideological & Civilizational Intelligence', ['Guided canon', 'Debate', 'Policy translation', 'Analysis of current events']],
  ['Technical & Future Skills', ['Tracks in AI and data, agritech, industrial engineering, public finance, health systems, climate infrastructure and media', 'Mission-driven projects']],
  ['Governance & Statecraft Simulation', ['Simulated parliaments', 'Budget labs', 'Diplomatic crisis exercises', 'Trade negotiation exercises']],
  ['Community, Character & Discipline', ['Communal labour', 'Physical and personal discipline', 'Service year', 'Ethical formation']],
]

const modules: MandateSeed[] = MODULES.map(([title, contents], i) => ({
  slug: `module-${slugify(title)}`, type: 'module', title, details: { purpose: '', contents }, sort_order: i + 1,
}))

// ------------------------------------------------------------------ B.8 rituals and culture

const rituals: MandateSeed[] = [
  ['Initiation', 'A study cycle, a community project and demonstrated discipline, then the oath.'],
  ['The oath', 'Renewed at each stage of the leadership pipeline.'],
  ['The Annual Continental Congress', 'Held in the fourth quarter of the annual rhythm, with policy publication.'],
  ['The Service Year', 'Part of the Community, Character & Discipline module.'],
  ['Communal Labour Days', 'Synchronised across chapters.'],
  ['The symbolic system', 'Flag, colours, dress for ceremonies, greeting and architecture.'],
  ['The reading canon', 'Studied together each year.'],
  ['Honours', 'Tied to service, competence and integrity.'],
].map(([title, summary], i) => ({ slug: `ritual-${slugify(title!)}`, type: 'ritual', title: title!, summary, sort_order: i + 1 }))

// ------------------------------------------------------------------ 3.7 sample programmes

const SAMPLE_PROGRAMME = '*Sample entry. It stands in for a programme RAU-PAM has yet to confirm.*'

const PROGRAMMES: [title: string, pillar: number, level: '' | 'campus', link: string][] = [
  ['Pan-African School of Thought', 5, '', 'An institution of the ideology production engine.'],
  ['Leadership Academy', 1, '', 'An institution of the institution production engine.'],
  ['Continental Debate League', 1, '', 'An institution of the institution production engine.'],
  ['Simulated AU and ECOWAS negotiations', 1, '', 'Linked to the Governance & Statecraft Simulation training module.'],
  ['Campus food security brigades', 3, 'campus', 'Part of the youth deployment of the Food & Land Systems pillar.'],
  ['Pan-African Cooperative Fund', 2, '', 'An institution of the economic production engine.'],
  ['Venture Studio', 2, '', 'An institution of the economic production engine.'],
  ['Service Year', 12, '', 'One of the rituals of RAU-PAM, and part of the Community, Character & Discipline module.'],
  ['Communal Labour Days', 12, '', 'One of the rituals of RAU-PAM, synchronised across chapters.'],
]

const programmes: MandateSeed[] = PROGRAMMES.map(([title, pillar, level, link], i) => {
  const summary = `${link} Under ${pillarName(pillar)}.`
  return {
    slug: slugify(title), type: 'initiative', title, pillar, is_sample: true, sort_order: i + 1,
    summary, details: { level }, body: `${summary}\n\n${SAMPLE_PROGRAMME}`,
  }
})

// ------------------------------------------------------------------ 3.8 sample publications

const PUBLICATIONS: [slug: string, title: string, kind: string, flagship: boolean, summary: string][] = [
  ['state-of-africa-report', 'State of Africa Report', 'annual_report', true, 'The annual State of Africa Report, an output of the ideology production engine. To be published.'],
  ['monthly-position-paper', 'Monthly position paper', 'position_paper', false, 'One of the monthly position papers from the ideology production engine. To be published.'],
  ['model-policy-blueprint', 'Model continental policy blueprint', 'policy_blueprint', false, 'A model continental policy blueprint from the ideology production engine. To be published.'],
  ['continental-congress-resolutions', 'Continental Congress resolutions', 'congress_news', false, 'The resolutions of the Annual Continental Congress, held in the fourth quarter of the annual rhythm. To be published.'],
]

const publications: MandateSeed[] = PUBLICATIONS.map(([slug, title, kind, flagship, summary], i) => ({
  slug, type: 'story', title, is_sample: true, sort_order: i + 1, summary,
  details: { kind, flagship }, body: `${summary}\n\n*Sample entry.*`,
}))

// ------------------------------------------------------------------ 3.9 the Canon Library

const canon: MandateSeed[] = [
  'African history from an African strategic lens',
  'Comparative civilization studies',
  'Political economy of underdevelopment',
  'Institution design',
  'Systems thinking',
  'Narrative warfare and media literacy',
].map((title, i) => ({
  slug: `canon-${slugify(title)}`, type: 'canon', title, sort_order: i + 1,
  summary: 'An area of the core curriculum. Readings to be added.',
}))

// ------------------------------------------------------------------ pages

/** Appendix A, word for word. */
const PREAMBLE = `## PREAMBLE

**REAL AFRICAN UNION – THE PAN AFRICAN MANDATE (RAU-PAM)**

IN THE NAME OF THE ALMIGHTY GOD, We, the members of the Real African Union – The Pan African Mandate, conscious of the unfinished task of African liberation and the historic responsibility placed upon our generation, do hereby establish this institution as a permanent platform for the formation of disciplined leadership, the construction of productive economies, and the realization of a sovereign and integrated continent.

Mindful that political independence without economic capacity, institutional continuity, and ethical public leadership remains incomplete, we affirm that the future of Africa will not be secured by aspiration alone, but by the deliberate and sustained development of competent men and women capable of governing systems, managing resources, and advancing the common good across generations.

Recognizing that the strength of a continent is determined by the quality of its institutions and the character of those entrusted with their stewardship, we commit ourselves to a culture of merit, discipline, accountability, and service.

Guided by the enduring vision of Pan-African unity and the shared destiny of African peoples everywhere, we resolve to transform that vision from a declaration of intent into a functioning architecture of cooperation expressed through aligned leadership, integrated production, coordinated policy, and collective capital.

We hold that sovereignty is constructed through knowledge, production, organization, and moral authority, and that the training of the young in these principles is the most secure foundation of a just and prosperous society.

Therefore, this Constitution establishes RAU-PAM as:

- a school for the formation of continentally conscious leaders,
- a platform for cooperative economic advancement,
- a laboratory for governance and institutional innovation,
- a network for the practical realization of African unity.

In this spirit, we bind ourselves to the long-term work of building systems that will outlive individuals, outlast circumstances, and serve as instruments for the advancement of Africa and its global diaspora.

With discipline as our method, production as our foundation, integrity as our ethic, and unity as our horizon, we commit this institution to the service of present and future generations.

---

*Full Constitution: to be published.*`

const PRIVACY = `## What we keep

What you send through the join form is stored so that the Secretariat can reply. Only administrators can read it. The form asks only what your pathway needs.

## If you are under 18

A parent or guardian must give their name and email address and agree before you can send the form. We reply to you, but we never add you to our news emails or send you marketing.

## The Cooperative Fund

Registering interest is not an offer of investment and no money is collected on this site. The form does not take amounts, payment or bank details.

## Text messages

We text you only if you give a phone number and tick the box that allows it.

## News by email

You get our news only if you sign up for it, and every email carries a link to unsubscribe. If you do, we keep your address on a do-not-send list so that we do not write to you again.

## Who handles it

The site stores its data with Supabase and sends email through Resend and texts through Arkesel. Your details pass through those services when they are in use.

To have your message or address deleted, write to us through the [join page](/join).`

const pages: MandateSeed[] = [
  {
    slug: 'constitution', type: 'page', title: 'Constitution',
    summary: 'The preamble to the Constitution of the Real African Union – The Pan-African Mandate.',
    body: PREAMBLE,
  },
  {
    slug: 'privacy', type: 'page', title: 'How your details are used',
    summary: 'What the join form keeps, who can read it, and how we look after people under 18.',
    body: PRIVACY,
  },
]

/** Every new item, pillars first so that programmes and publications can name theirs. All are published. */
export const MANDATE_ITEMS: MandateSeed[] = [
  ...pillars,
  ...engines,
  ...layers,
  ...decades,
  ...modules,
  ...rituals,
  ...programmes,
  ...publications,
  ...canon,
  ...pages,
]
