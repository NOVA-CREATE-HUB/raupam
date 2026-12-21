import type { ContentItem, Store } from './types.js'

type Seed = Partial<ContentItem> & Pick<ContentItem, 'slug' | 'type' | 'title'>

const art = (name: string) => `/images/derived/${name}.webp`
const SAMPLE_NOTE = '*This entry is sample content. It shows how the page works and will be replaced once RAU-PAM confirms its programmes.*'

/** Clearly marked sample entries. They describe ideas and the artwork, never claims about RAU-PAM. */
const items: Seed[] = [
  {
    slug: 'two-chairs', type: 'initiative', title: 'Two Chairs', category: 'Dialogue', is_featured: true, is_sample: true,
    summary: 'Two people who disagree sit down facing each other, and each explains the other’s view until it is recognised.',
    image_url: art('detail-hands'), image_alt: 'Close view of the mural: two hands clasped over a gold map of Africa.',
    body: `The emblem puts two people at the same height, face to face. This format borrows that arrangement.\n\n## How a session runs\n\n1. Two people sit opposite each other with a question between them.\n2. The first speaks. The second listens, then repeats the view until the first says: yes, that is what I mean.\n3. They swap.\n\nNobody has to agree at the end. The aim is to be able to describe someone fairly while disagreeing with them.\n\n## What it needs\n\nTwo chairs, a host and an hour. It works in a school hall, a church, a mosque or a kitchen.\n\n${SAMPLE_NOTE}`,
  },
  {
    slug: 'strip-by-strip', type: 'initiative', title: 'Strip by Strip', category: 'Culture', is_sample: true, sort_order: 1,
    summary: 'A shared cloth made by many hands. Each group weaves one strip, and the strips are sewn together in public.',
    image_url: art('detail-weave'), image_alt: 'Close view of the mural: kente strips crossing at the foot of the woven heart.',
    body: `Kente is woven in long, narrow strips that are sewn edge to edge. One strip is a ribbon. Many strips are a garment.\n\n## The idea\n\nEach group makes a strip in its own pattern. No group sees the whole until the day the strips are joined.\n\n## Why it fits\n\nThe finished cloth keeps every pattern distinct. Nothing is blended away, and it holds together anyway.\n\n${SAMPLE_NOTE}`,
  },
  {
    slug: 'the-other-side-of-the-map', type: 'initiative', title: 'The Other Side of the Map', category: 'Learning', is_sample: true, sort_order: 2,
    summary: 'A reading circle where every book comes from a part of the continent that the group knows least.',
    image_url: art('detail-continent'), image_alt: 'Close view of the mural: a gold map of Africa behind clasped hands.',
    body: `Most of us can name more cities outside Africa than in the region furthest from our own.\n\n## How it works\n\nThe group marks the part of the map it knows least and starts there: one novel, one history and one cookbook. Then it moves to the next blank space.\n\n${SAMPLE_NOTE}`,
  },
  {
    slug: 'open-table', type: 'initiative', title: 'Open Table', category: 'Event', is_sample: true, sort_order: 3,
    summary: 'One long table, one shared meal, and a seat beside somebody you have not met.',
    image_url: art('detail-figure-right'), image_alt: 'Close view of the mural: the right-hand figure in profile, edged in green.',
    body: `Bring a dish from home and the story of who taught you to make it.\n\n## The one rule\n\nYou may not sit next to the person you came with.\n\n${SAMPLE_NOTE}`,
  },
  {
    slug: 'reading-the-emblem', type: 'story', title: 'Reading the emblem', category: 'Culture', is_featured: true, is_sample: true,
    summary: 'Four details carry the whole idea: the faces, the hands, the cloth and the continent.',
    image_url: art('detail-cloth'), image_alt: 'Close view of the mural: a band of yellow and green kente crossing over itself.',
    body: `A good emblem can be read by someone who never sees the name beside it. This one can.\n\n## The faces\n\nThey are in profile and level with each other. Neither looks down.\n\n## The hands\n\nThey meet at the exact centre, the only point where the two figures touch. One outline is orange and the other green. Where the fingers lock, you have to look twice to tell whose is whose.\n\n## The cloth\n\nThe heart is one woven band that passes over and under itself. Pull one end and the whole shape tightens.\n\n## The continent\n\nAfrica sits behind the hands without a single border drawn on it.\n\n${SAMPLE_NOTE}`,
  },
  {
    slug: 'why-a-wall', type: 'story', title: 'Why a wall?', category: 'Notes', is_sample: true, sort_order: 1,
    summary: 'A painting in a gallery waits for visitors. A mural meets people on their way to buy bread.',
    image_url: art('detail-wall'), image_alt: 'The painted edge of the mural meeting bare red brick.',
    body: `A wall has no opening hours. It asks for no ticket and no invitation.\n\nThat makes it a fair test for a message about unity: it has to make sense to someone walking past with their hands full.\n\n${SAMPLE_NOTE}`,
  },
  {
    slug: 'a-note-on-the-colours', type: 'story', title: 'A note on the colours', category: 'Notes', is_sample: true, sort_order: 2,
    summary: 'Clay, gold and deep brown: where this site’s palette comes from.',
    image_url: art('detail-figure-left'), image_alt: 'Close view of the mural: the left-hand figure in profile, edged in orange.',
    body: `Every colour on this site was chosen to sit beside the artwork without competing with it.\n\nThe **clay** follows the ground behind the left-hand figure. The **gold** follows the map. The near-black is close to the brown of the two silhouettes.\n\nGreen is left to the cloth, where it belongs.\n\n${SAMPLE_NOTE}`,
  },
  ...(
    [
      ['the-whole-wall', 'The whole wall', 'mural-1600', 'The full mural: two silhouetted figures clasp hands inside a kente heart, above the words African Union, Unity in Love.', 'Mural'],
      ['one-grip', 'One grip', 'detail-hands', 'Two hands clasped over a gold map of Africa.', 'Detail'],
      ['over-and-under', 'Over and under', 'detail-cloth', 'A band of yellow and green kente crossing over itself.', 'Cloth'],
      ['facing-across', 'Facing across', 'detail-figure-left', 'The left-hand figure in profile, edged in orange.', 'Detail'],
      ['where-the-strips-meet', 'Where the strips meet', 'detail-weave', 'Kente strips interlocking at the foot of the heart.', 'Cloth'],
      ['paint-and-brick', 'Paint and brick', 'detail-wall', 'The painted edge of the mural meeting bare red brick.', 'Mural'],
      ['no-borders-drawn', 'No borders drawn', 'detail-continent', 'A gold map of Africa with no borders marked.', 'Detail'],
    ] as const
  ).map(
    ([slug, title, image, alt, category], i): Seed => ({
      slug, type: 'gallery', title, category, sort_order: i, is_sample: false,
      summary: alt, image_url: art(image), image_alt: alt,
    }),
  ),
  {
    slug: 'about-this-site', type: 'page', title: 'About this site',
    summary: 'What is real here, what is sample content, and how your details are used.',
    body: `## What is real\n\nThe name, the tagline and the artwork were supplied for this project. The forms work, and the cloth on the [join page](/join) grows with each message.\n\n## What is sample content\n\nAnything marked **Sample** stands in for programmes and news that RAU-PAM has yet to confirm. It makes no claim about the organisation’s work.\n\n## Your details\n\nWhat you send through the form is stored so that somebody can reply. Only administrators can read it. The public cloth shows a colour for each message and nothing else.`,
  },
]

/** Adds the sample entries to an empty database. Existing content is never touched. */
export async function seed(store: Store): Promise<number> {
  if ((await store.count('content_items')) > 0) return 0
  const published_at = new Date().toISOString()
  for (const item of items) await store.insert('content_items', { ...item, is_published: true, published_at })
  return items.length
}
