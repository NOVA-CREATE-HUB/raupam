import { ARCHIVED_SLUGS, MANDATE_ITEMS, MURAL_SLUGS, NOTE_SLUGS, RENAMED_ALT, RENAMED_MEDIA_ALT, type MandateSeed } from './mandate.js'
import type { ContentItem, Store } from './types.js'

type Seed = Partial<ContentItem> &
  Pick<ContentItem, 'slug' | 'type' | 'title'> & { category?: keyof typeof CATEGORIES; tags?: (keyof typeof TAGS)[] }

const CATEGORIES = {
  Dialogue: 'People listening to each other.',
  Culture: 'Cloth, art and the stories behind them.',
  Learning: 'Reading and finding out.',
  Event: 'Things that happen in a room, at a time.',
  Notes: 'Short thoughts on the project.',
  Mural: 'The whole wall and its edges.',
  Detail: 'Close views of one part of the mural.',
  Cloth: 'The woven heart, strip by strip.',
}
const TAGS = { Kente: 'kente', Hands: 'hands', 'The emblem': 'the-emblem', 'Public art': 'public-art', Books: 'books', Food: 'food', Music: 'music', Colour: 'colour' }

const art = (name: string) => `/images/derived/${name}.webp`
const SCENE_ALT =
  'The mural on a wall: two silhouetted figures clasp hands inside a heart of woven kente cloth.'
const SAMPLE_NOTE = '*This entry is sample content. It shows how the page works and will be replaced once RAU-PAM confirms its programmes.*'

/** What to look at in each gallery picture. The descriptions for people who cannot see them are separate. */
const LOOK_FOR: Record<string, string> = {
  'the-whole-wall': 'Read it from the outside in: two figures, the cloth between them, the map behind their hands, and the words along the bottom.',
  'one-grip': 'Follow the orange outline and the green one. They cross so often that the grip reads as one shape.',
  'over-and-under': 'Each band passes over one strip and under the next, so no single strip lies on top all the way round.',
  'facing-across': 'Edged in orange, with its head level with the other figure’s. Neither one looks down.',
  'where-the-strips-meet': 'At the foot of the heart the patterns change and the strips lock together, like the seams in a woven cloth.',
  'paint-and-brick': 'Where the paint stops, bare brick takes over. The word Love sits right at the edge.',
  'no-borders-drawn': 'The continent is one gold shape. Madagascar is there; country borders are not.',
}

/**
 * The first sample entries, from before the mandate. They describe ideas and the artwork, never
 * claims about RAU-PAM. Most are now archived (see mandate.ts); they are kept so they can be restored.
 */
const legacy: Seed[] = [
  {
    slug: 'two-chairs', type: 'initiative', title: 'Two Chairs', category: 'Dialogue', tags: ['Hands'], is_featured: true, is_sample: true,
    summary: 'Two people who disagree sit down facing each other, and each explains the other’s view until it is recognised.',
    image_url: art('detail-hands'), image_alt: 'Close view of the mural: two hands clasped over a gold map of Africa.',
    body: `The emblem puts two people at the same height, face to face. This format borrows that arrangement.\n\n## How a session runs\n\n1. Two people sit opposite each other with a question between them.\n2. The first speaks. The second listens, then repeats the view until the first says: yes, that is what I mean.\n3. They swap.\n\nNobody has to agree at the end. The aim is to be able to describe someone fairly while disagreeing with them.\n\n## What it needs\n\nTwo chairs, a host and an hour. It works in a school hall, a church, a mosque or a kitchen. [See how to host a session](/host-two-chairs).\n\n${SAMPLE_NOTE}`,
  },
  {
    slug: 'strip-by-strip', type: 'initiative', title: 'Strip by Strip', category: 'Culture', tags: ['Kente'], is_sample: true, sort_order: 1,
    summary: 'A shared cloth made by many hands. Each group weaves one strip, and the strips are sewn together in public.',
    image_url: art('detail-weave'), image_alt: 'Close view of the mural: kente strips crossing at the foot of the woven heart.',
    body: `Kente is woven in long, narrow strips that are sewn edge to edge. One strip is a ribbon. Many strips are a garment.\n\n## The idea\n\nEach group makes a strip in its own pattern. No group sees the whole until the day the strips are joined.\n\n## Why it fits\n\nThe finished cloth keeps every pattern distinct. Nothing is blended away, and it holds together anyway.\n\n${SAMPLE_NOTE}`,
  },
  {
    slug: 'the-other-side-of-the-map', type: 'initiative', title: 'The Other Side of the Map', category: 'Learning', tags: ['Books'], is_sample: true, sort_order: 2,
    summary: 'A reading circle where every book comes from a part of the continent that the group knows least.',
    image_url: art('cover-map'), image_alt: 'The map of Africa from the emblem, in gold on green.',
    body: `Most of us can name more cities outside Africa than in the region furthest from our own.\n\n## How it works\n\nThe group marks the part of the map it knows least and starts there: one novel, one history and one cookbook. Then it moves to the next blank space.\n\n${SAMPLE_NOTE}`,
  },
  {
    slug: 'open-table', type: 'initiative', title: 'Open Table', category: 'Event', tags: ['Food'], is_sample: true, sort_order: 3,
    summary: 'One long table, one shared meal, and a seat beside somebody you have not met.',
    image_url: art('cover-table'), image_alt: 'A long table seen from above with a woven runner down the middle. Eleven seats are dark and one is yellow.',
    body: `Bring a dish from home and the story of who taught you to make it.\n\n## The one rule\n\nYou may not sit next to the person you came with.\n\n${SAMPLE_NOTE}`,
  },
  {
    slug: 'reading-the-emblem', type: 'story', title: 'Reading the emblem', category: 'Culture', tags: ['The emblem', 'Hands', 'Kente'], is_featured: true, is_sample: true,
    summary: 'Four details carry the whole idea: the faces, the hands, the cloth and the continent.',
    image_url: art('detail-cloth'), image_alt: 'Close view of the mural: bands of yellow and green kente looping over each other.',
    body: `A good emblem can be read by someone who never sees the name beside it. This one can.\n\n## The faces\n\nThey are in profile and level with each other. Neither looks down.\n\n## The hands\n\nTwo hands lock at the centre of the heart, and a second hand rests at each back. One outline is orange and the other green. Where the fingers lock, you have to look twice to tell whose is whose.\n\n## The cloth\n\nThe heart is made of kente that passes over and under itself. At the foot, strips with different patterns cross and hold each other in place.\n\n## The continent\n\nAfrica sits behind the hands without a single border drawn on it.\n\n${SAMPLE_NOTE}`,
  },
  {
    slug: 'why-a-wall', type: 'story', title: 'Why a wall?', category: 'Notes', tags: ['Public art'], is_sample: true, sort_order: 1,
    summary: 'A painting in a gallery waits for visitors. A mural meets people on their way to buy bread.',
    image_url: art('detail-wall'), image_alt: 'The corner of the mural: the word Love in gold paint, beside bare brick.',
    body: `A wall has no opening hours. It asks for no ticket and no invitation.\n\nThat makes it a fair test for a message about unity: it has to make sense to someone walking past with their hands full.\n\n${SAMPLE_NOTE}`,
  },
  {
    slug: 'a-note-on-the-colours', type: 'story', title: 'A note on the colours', category: 'Notes', tags: ['Colour', 'The emblem'], is_sample: true, sort_order: 2,
    summary: 'Brown, rust, green and gold: every colour here was taken from the emblem.',
    image_url: art('cover-colours'), image_alt: 'Six bands of flat colour: brown, rust, green, yellow, orange and gold.',
    body: `Every colour on this site was measured from the emblem.\n\nThe deep **brown** of the lettering and the dark rooms is the brown of the two figures. **Rust**, **yellow** and **green** come from the cloth, and the thin **gold** lines from the map.\n\nThe pale linen behind everything is the one colour we added. It is there to let the others speak.\n\n${SAMPLE_NOTE}`,
  },
  ...(
    [
      ['the-whole-wall', 'The whole wall', 'mural-1600', RENAMED_ALT['the-whole-wall']![1], 'Mural', ['Public art']],
      ['one-grip', 'One grip', 'detail-hands', 'Two hands clasped over a gold map of Africa.', 'Detail', ['Hands']],
      ['over-and-under', 'Over and under', 'detail-cloth', 'Bands of yellow and green kente looping over each other.', 'Cloth', ['Kente']],
      ['facing-across', 'Facing across', 'detail-figure-left', 'The left-hand figure in profile, edged in orange.', 'Detail', ['The emblem']],
      ['where-the-strips-meet', 'Where the strips meet', 'detail-weave', 'Kente strips interlocking at the foot of the heart.', 'Cloth', ['Kente']],
      ['paint-and-brick', 'Paint and brick', 'detail-wall', 'The corner of the mural: the word Love in gold paint, beside bare brick.', 'Mural', ['Public art']],
      ['no-borders-drawn', 'No borders drawn', 'detail-continent', 'A gold map of Africa with no borders marked.', 'Detail', ['The emblem']],
    ] as const
  ).map(
    ([slug, title, image, alt, category, tags], i): Seed => ({
      slug, type: 'gallery', title, category, tags: [...tags], sort_order: i, is_sample: false,
      summary: LOOK_FOR[slug], image_url: art(image), image_alt: alt,
    }),
  ),
  {
    slug: 'the-left-hand-washes-the-right', type: 'story', title: 'The left hand washes the right', category: 'Culture', tags: ['Hands'],
    status: 'pending', is_sample: true, sort_order: 3,
    summary: 'An Akan proverb says the two hands wash each other. The mural paints the same thought.',
    image_url: art('detail-hands'), image_alt: 'Close view of the mural: two hands clasped over a gold map of Africa.',
    body: `Try to wash one hand on its own. It can be done, badly.\n\nAn Akan proverb puts it in a line: the left hand washes the right, and the right hand washes the left. It is usually said when one person helps another who will some day help them back.\n\nIn the mural the fingers are locked so closely that it is hard to say who is holding whom.\n\n${SAMPLE_NOTE}`,
  },
  {
    slug: 'walk-to-the-wall', type: 'initiative', title: 'Walk to the Wall', category: 'Event', tags: ['Public art'],
    is_sample: true, sort_order: 4,
    summary: 'A slow group walk to a painted wall, with one question to answer when you get there.',
    image_url: art('scene-1920'), image_alt: 'A street with the mural filling the end wall of a brick building.',
    body: `Pick a mural within walking distance. Go on foot, with people you do not usually walk with.\n\n## The question\n\nWhat would this wall say if the paint were gone? Everybody answers before anybody discusses.\n\n${SAMPLE_NOTE}`,
  },
  {
    slug: 'one-song-each', type: 'initiative', title: 'One Song Each', category: 'Event', tags: ['Music'],
    status: 'draft', is_sample: true, sort_order: 5,
    summary: 'Everyone brings a song in a language that nobody else in the room speaks.',
    image_url: art('detail-figure-left'), image_alt: 'Close view of the mural: the left-hand figure in profile, edged in orange.',
    body: `Play the song once without explaining it. Ask the room what they think it is about. Then translate it.\n\nStill to decide: how long an evening this makes, and whether recordings are allowed.\n\n${SAMPLE_NOTE}`,
  },
  {
    slug: 'host-two-chairs', type: 'page', title: 'Host a Two Chairs session', is_sample: true, tags: ['Hands'],
    summary: 'What you need, how the hour runs and how to tell us you want to try it.',
    sections: [
      {
        kind: 'hero', heading: 'All it takes is two chairs and an hour',
        body: 'Two people who disagree sit facing each other. Each explains the other’s view until the other says: yes, that is what I mean.',
        image_url: art('scene-1920'), image_alt: SCENE_ALT,
      },
      {
        kind: 'features', heading: 'What you need',
        items: [
          { title: 'A question people really differ on', body: 'Small and local works better than large and abstract. “Should the market close on Sundays?” beats “What is justice?”' },
          { title: 'A host who can stay quiet', body: 'The host keeps time and asks one thing: did they get it right?' },
          { title: 'A room with no stage', body: 'Put the chairs at the same height, with everyone else in a circle around them.' },
        ],
      },
      {
        kind: 'text_image', heading: 'How the hour runs', image_side: 'right',
        body: 'The first person speaks for five minutes. The second repeats the view back, and tries again until it is right. Then they swap.\n\nLeave the last twenty minutes for everyone in the circle.',
        image_url: art('cover-chairs'), image_alt: 'Two chairs of the same height, facing each other.',
      },
      {
        kind: 'text_image', heading: 'Where the idea comes from', image_side: 'left',
        body: 'In the emblem, two people stand at the same height and look straight at each other. The format asks the same of anyone who sits down.\n\nRead more about it in [Two Chairs](/initiatives/two-chairs).',
        image_url: art('detail-hands'), image_alt: 'Close view of the mural: two hands clasped over a gold map of Africa.',
      },
      {
        kind: 'cta', heading: 'Want to try one?',
        body: 'This page is sample content, but the form is real. Tell us where you are and who would come.',
        label: 'Write to us', href: '/join',
      },
    ],
  },
  {
    slug: 'about-this-site', type: 'page', title: 'About this site',
    summary: 'What is real here, what is sample content, and how your details are used.',
    body: `## What is real\n\nThe name, the tagline and the artwork were supplied for this project. The forms work, and each message sent through the [join page](/join) adds a strip to a shared cloth.\n\n## What is sample content\n\nAnything marked **Sample** stands in for programmes and news that RAU-PAM has yet to confirm. It makes no claim about the organisation’s work.\n\n## Your details\n\nWhat you send through the form is stored so that somebody can reply. Only administrators can read it. The public cloth shows a coloured strip for each message and nothing else.\n\n**Text messages.** We text you only if you give a phone number and tick the box that allows it.\n\n**Updates by email.** You get these only if you sign up for them, and every one carries a link to unsubscribe. If you do, we keep your address on a do-not-send list so that we do not write to you again.\n\n**Who handles it.** The site is built to store its data with Supabase and to send email through Resend and texts through Arkesel. Your details pass through those services when they are in use.\n\nTo have your message or address deleted, write to us through the [join page](/join).`,
  },
]

/** Uses the category or tag with this address if there is one, and adds it otherwise. */
async function ensureTerms(store: Store) {
  const ids = { categories: new Map<string, string>(), tags: new Map<string, string>() }
  for (const [name, description] of Object.entries(CATEGORIES)) {
    const slug = name.toLowerCase()
    const { rows } = await store.list('categories', { where: { slug }, limit: 1 })
    ids.categories.set(name, (rows[0] ?? (await store.insert('categories', { name, slug, description }))).id)
  }
  for (const [name, slug] of Object.entries(TAGS)) {
    const { rows } = await store.list('tags', { where: { slug }, limit: 1 })
    ids.tags.set(name, (rows[0] ?? (await store.insert('tags', { name, slug }))).id)
  }
  return ids
}

/** The supplied artwork, so the media library is useful from the start. The files ship with the site. */
const artwork: [name: string, title: string, alt: string, folder: string, width: number, height: number, size: number][] = [
  ['mural-1600', 'The mural', RENAMED_MEDIA_ALT['supplied/mural-1600.webp']![1], 'Mural', 1600, 1097, 187_600],
  ['sketch-1600', 'The mural as a chalk sketch', 'A charcoal and chalk drawing of the mural on pale brick.', 'Mural', 1600, 1097, 245_400],
  ['emblem-960', 'Emblem', 'Two figures clasping hands inside a heart of woven kente, with Africa behind their hands.', 'Brand', 960, 756, 108_400],
  ['detail-hands', 'Hands', 'Two hands clasped over a gold map of Africa.', 'Details', 840, 420, 82_700],
  ['detail-cloth', 'Cloth', 'Bands of yellow and green kente crossing over each other.', 'Details', 780, 390, 87_800],
  ['detail-continent', 'Continent', 'A gold map of Africa behind clasped hands.', 'Details', 500, 500, 58_700],
  ['detail-figure-left', 'Left-hand figure', 'The left-hand figure in profile, edged in orange.', 'Details', 600, 840, 80_300],
  ['detail-figure-right', 'Right-hand figure', 'The right-hand figure in profile, edged in green.', 'Details', 600, 840, 78_400],
  ['detail-weave', 'Foot of the heart', 'Kente strips interlocking at the foot of the heart.', 'Details', 555, 370, 44_200],
  ['detail-wall', 'Paint and brick', 'The corner of the mural, with the word Love, meeting red brick.', 'Details', 420, 315, 25_900],
  ['scene-1920', 'The mural in the street', 'A street with the mural filling the end wall of a brick building.', 'Mural', 1920, 953, 202_700],
  ['cover-map', 'Map cover', 'The map of Africa from the emblem, in gold on green.', 'Covers', 1500, 1000, 12_000],
  ['cover-table', 'Table cover', 'A long table seen from above with a woven runner. Eleven seats are dark and one is yellow.', 'Covers', 1500, 1000, 28_700],
  ['cover-chairs', 'Chairs cover', 'Two chairs of the same height, facing each other.', 'Covers', 1500, 1000, 13_300],
  ['cover-colours', 'Colours cover', 'Six bands of flat colour: brown, rust, green, yellow, orange and gold.', 'Covers', 1500, 1000, 3_700],
]

/** The older entries as they are after the mandate: most archived, the notes typed, the gallery the mural. */
const items: Seed[] = legacy.map((item): Seed => {
  if ((ARCHIVED_SLUGS as readonly string[]).includes(item.slug)) return { ...item, status: 'archived', is_featured: false }
  if ((NOTE_SLUGS as readonly string[]).includes(item.slug)) return { ...item, details: { kind: 'note', flagship: false } }
  if ((MURAL_SLUGS as readonly string[]).includes(item.slug)) return { ...item, details: { collection: 'mural' } }
  return item
})

/**
 * Adds mandate items whose address is still free, and returns their addresses. Programmes and publications
 * are linked to their pillar by number. Items already there are never changed.
 */
export async function addMandateItems(store: Store, list: MandateSeed[] = MANDATE_ITEMS): Promise<string[]> {
  const added: string[] = []
  const now = new Date().toISOString()
  const pillarIds = new Map<number, string>()
  const { rows: pillars } = await store.list('content_items', { where: { type: 'pillar' } })
  for (const pillar of pillars) pillarIds.set(Number(pillar.details?.number), pillar.id)
  for (const { pillar, ...item } of list) {
    if ((await store.count('content_items', { where: { slug: item.slug } })) > 0) continue
    const status = item.status ?? 'published'
    const row = await store.insert('content_items', {
      ...item,
      status,
      published_at: status === 'published' ? now : null,
      ...(pillar && { pillar_id: pillarIds.get(pillar) ?? null }),
    })
    if (row.type === 'pillar') pillarIds.set(Number(row.details.number), row.id)
    added.push(row.slug)
  }
  return added
}

/** Adds the sample entries and the mandate's content to an empty database. Existing content is never touched. */
export async function seed(store: Store): Promise<number> {
  if ((await store.count('content_items')) > 0) return 0
  const ids = await ensureTerms(store)
  const now = new Date().toISOString()
  for (const { category, tags = [], status = 'published', ...item } of items) {
    const published_at = status === 'published' ? now : null
    const { id: content_id } = await store.insert('content_items', { ...item, status, published_at })
    if (category) await store.insert('content_categories', { content_id, category_id: ids.categories.get(category)! })
    for (const tag of tags) await store.insert('content_tags', { content_id, tag_id: ids.tags.get(tag)! })
  }
  for (const [name, title, alt, folder, width, height, size] of artwork) {
    await store.insert('media', {
      path: `supplied/${name}.webp`, url: art(name), kind: 'image', mime: 'image/webp',
      title, alt, folder, width, height, size, credit: folder === 'Covers' ? 'Drawn for this site, in the emblem’s colours' : 'Supplied for the project',
    })
  }
  return items.length + (await addMandateItems(store)).length
}
