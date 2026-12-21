/**
 * The settings defaults as they were before the mandate rework (commit 2f69351). The mandate update
 * compares stored rows with these: a row still equal to its old default is removed, so the new default
 * applies. Do not edit: these are a record, not settings.
 */
const HOME_PARTS = ['emblem', 'divided', 'story', 'initiatives', 'updates', 'gallery', 'join'] as const

export const OLD_DEFAULTS: Record<string, Record<string, unknown>> = {

  brand: {
    name: 'RAU-PAM',
    full_name: 'Real African Union',
    strapline: 'The Pan-African Mandate',
    tagline: 'Rewiring the African Mind',
    logo_url: '',
    favicon_url: '',
    default_theme: 'system',
  },
  hero: {
    headline: 'African unity, in love.',
    subtitle:
      'Two people, one cloth, and a continent behind their joined hands. This is the Real African Union: the Pan-African Mandate.',
    mission: '',
    image_url: '',
    image_alt:
      'Mural of two silhouetted figures clasping hands over a map of Africa, inside a heart woven from kente cloth. Lettering reads: African Union, Unity in Love.',
    primary_label: 'Add your thread',
    primary_href: '/join',
    secondary_label: 'Read the story',
    secondary_href: '/story',
  },
  sections: { emblem: true, divided: true, story: true, initiatives: true, updates: true, gallery: true, join: true, order: [...HOME_PARTS] },
  pictures: {
    sketch_url: '',
    portrait_url: '',
    portrait_alt: 'Two figures clasp hands inside a heart of woven cloth, drawn in points of colour.',
    story_left_url: '',
    story_left_alt: 'Detail of the mural: the left-hand figure in profile, edged in orange.',
    story_right_url: '',
    story_right_alt: 'Detail of the mural: the right-hand figure in profile, edged in green.',
    story_hands_url: '',
    story_hands_alt: 'Detail of the mural: two hands clasped over a gold map of Africa.',
    lamp_url: '',
    lamp_alt: 'The whole mural: two figures clasp hands over a map of Africa, inside a heart of woven cloth, above the words African Union, Unity in Love.',
  },
  story: {
    heading: 'A union starts between two people.',
    body: `Look at the emblem before you read a word. Nobody in it stands alone. Two figures face each other at the same height, fingers locked, with a hand at each back.

Between them, woven cloth crosses itself, passes over and under, and forms a heart. Kente is made in narrow strips, woven one at a time, then sewn edge to edge until they are strong enough to wear.

That is the idea carried in the name. **Real African Union** is about people before institutions, and **rewiring the African mind** begins with how we see the person across from us.`,
    mission: '',
    vision: '',
    leadership: [],
  },
  navigation: {
    items: [
      { label: 'Story', href: '/story' },
      { label: 'Initiatives', href: '/initiatives' },
      { label: 'Updates', href: '/updates' },
      { label: 'Gallery', href: '/gallery' },
      { label: 'Contact', href: '/join' },
    ],
    cta_label: 'Add your thread',
    cta_href: '/join',
  },
  join: {
    heading: 'Add your thread',
    intro:
      'Contact us here. Ask a question, offer your time or make a pledge. Every message adds one strip to the cloth on this page. Only the colour of your strip is public, never your details.',
    categories: ['Pledge for unity', 'Volunteer', 'Partnership', 'General enquiry'],
  },
  seo: {
    title: 'RAU-PAM: Real African Union, the Pan-African Mandate',
    description: 'African unity, in love. Real African Union, the Pan-African Mandate: rewiring the African mind.',
    image_url: '',
    pages: [],
  },
  notice: {
    enabled: true,
    text: 'Demonstration site. Entries marked “Sample” stand in for content RAU-PAM has yet to confirm.',
  },
}

/** Earlier wordings that a stored row may still hold: the join introduction before commit 7f1c864. */
export const OLDER_DEFAULTS: Record<string, Record<string, unknown>[]> = {
  join: [
    {
      ...OLD_DEFAULTS.join,
      intro:
        'Write to us, offer your time or make a pledge. Every message adds one strip to the cloth on this page. Only the colour of your strip is public, never your details.',
    },
  ],
}
