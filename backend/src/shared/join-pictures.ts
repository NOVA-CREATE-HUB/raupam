import type { Pathway } from './kinds.js'

/** The photographs supplied beside the four ways to join: what each shows, and who took it. */
export const JOIN_PICTURES: Record<Pathway, { alt: string; credit: string }> = {
  chapter: { alt: 'Students in white T-shirts sit in a row with open books, listening. One booklet is headed “Goals”.', credit: 'Emmanuel Ikwuegbu, Unsplash' },
  academy: { alt: 'Seen from behind, a speaker with a microphone gestures to a full lecture hall.', credit: 'Miguel Henriques, Unsplash' },
  fund: { alt: 'Grain runs through the cupped hands of a woman in a flowered dress.', credit: 'Ali Mkumbwa, Unsplash' },
  policy: { alt: 'A broadcaster in headphones reads from a page at a studio microphone.', credit: 'Emmanuel Ikwuegbu, Unsplash' },
}
