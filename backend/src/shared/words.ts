/**
 * Every sentence the site and its automatic messages use that is not a piece of content or a
 * setting of its own. The API validates against this list, the site reads the saved wording from
 * the settings, and the CMS builds its forms from it. It imports nothing, so the browser can use it too.
 */
export interface Word {
  /** What the field is called in the CMS. */
  label: string
  /** The original wording, used until somebody changes it. */
  value: string
  /** Shown as a larger box. */
  long?: true
  /** May be left empty, which removes it from the page. */
  optional?: true
  hint?: string
  /** Names that may be written in braces, such as {name}. */
  vars?: readonly string[]
}

export interface WordGroup {
  title: string
  /** Where on the public site to see it. */
  path?: string
  note?: string
}

/** The part of a key before its first dot names the group. */
export const WORD_GROUPS = {
  home: { title: 'Home page', path: '/' },
  emblem: { title: 'Emblem, taken apart', path: '/', note: 'The words around the emblem that comes apart on the home page.' },
  story: { title: 'Story page', path: '/story' },
  initiatives: { title: 'Initiatives page', path: '/initiatives' },
  updates: { title: 'Updates page', path: '/updates' },
  gallery: { title: 'Gallery page', path: '/gallery' },
  join: { title: 'Join page and form', path: '/join' },
  item: { title: 'Inside an item', path: '/initiatives', note: 'Small labels on the page of a single initiative, update or picture.' },
  footer: { title: 'Footer and newsletter', path: '/' },
  unsubscribe: { title: 'Unsubscribe page', path: '/unsubscribe' },
  missing: { title: 'Page not found', path: '/no-such-page' },
} as const satisfies Record<string, WordGroup>

export const WORDS = {
  'home.sketch_label': { label: 'Label under the first picture', value: 'Chalk sketch' },
  'home.mural_label': { label: 'Label under the finished picture', value: 'Finished mural' },
  'home.divided_fallen': { label: 'Line that falls', value: 'Divided, we fall.' },
  'home.divided_risen': { label: 'Line that stands', value: 'Held together, we stand.' },
  'home.story_link': { label: 'Link to the story', value: 'Read the whole story' },
  'home.initiatives_heading': { label: 'Initiatives heading', value: 'Ways to begin' },
  'home.initiatives_more': { label: 'Link on the first initiative', value: 'See how it works' },
  'home.initiatives_link': { label: 'Link to all initiatives', value: 'All initiatives' },
  'home.updates_heading': { label: 'Updates heading', value: 'Latest writing' },
  'home.updates_link': { label: 'Link to all updates', value: 'All updates' },
  'home.gallery_heading': { label: 'Gallery heading', value: 'Look closer' },
  'home.gallery_link': { label: 'Link to the gallery', value: 'Open the gallery' },

  'emblem.heading': { label: 'Heading', value: 'Four parts, one emblem.' },
  'emblem.figures_name': { label: 'First part', value: 'The two figures' },
  'emblem.figures_text': { label: 'About the first part', value: 'Same height, eye to eye. Neither looks down.', long: true, optional: true },
  'emblem.cloth_name': { label: 'Second part', value: 'The cloth' },
  'emblem.cloth_text': { label: 'About the second part', value: 'Woven bands cross over and under each other until they make a heart.', long: true, optional: true },
  'emblem.hands_name': { label: 'Third part', value: 'The hands' },
  'emblem.hands_text': { label: 'About the third part', value: 'Fingers locked at the centre of the heart, and a second hand at each back.', long: true, optional: true },
  'emblem.continent_name': { label: 'Fourth part', value: 'The continent' },
  'emblem.continent_text': { label: 'About the fourth part', value: 'One shape, Madagascar included. No borders drawn.', long: true, optional: true },
  'emblem.together': { label: 'Slider, start', value: 'Together' },
  'emblem.apart': { label: 'Slider, end', value: 'Apart' },

  'story.title': { label: 'Name of the page', value: 'Our story', hint: 'Shown in the browser tab.' },
  'story.mission_heading': { label: 'Mission heading', value: 'Mission' },
  'story.vision_heading': { label: 'Vision heading', value: 'Vision' },
  'story.people_heading': { label: 'Leadership heading', value: 'The people' },
  'story.lamp_heading': { label: 'Heading beside the lamp', value: 'Find the hands in the dark.' },
  'story.lamp_text': { label: 'Text beside the lamp', value: 'Take the lamp and look for the place where one hand becomes the other. Then come and add your own thread.', long: true, optional: true },

  'initiatives.title': { label: 'Heading', value: 'Initiatives' },
  'initiatives.intro': { label: 'Introduction', value: 'Unity is something people do together. These are ways to begin.', long: true, optional: true },
  'initiatives.description': { label: 'Description for search engines', value: 'Ways to practise unity with other people: conversations, shared work, reading and meals.', long: true, optional: true },
  'initiatives.empty': { label: 'When there is nothing to show', value: 'The first initiatives are still being prepared.', long: true },

  'updates.title': { label: 'Heading', value: 'Updates' },
  'updates.intro': { label: 'Introduction', value: 'News, notes and things worth a second look, newest first.', long: true, optional: true },
  'updates.read': { label: 'Link on an update', value: 'Read this update' },
  'updates.description': { label: 'Description for search engines', value: 'News and notes from RAU-PAM, newest first.', long: true, optional: true },
  'updates.empty': { label: 'When there is nothing to show', value: 'No updates yet. The first will appear here.', long: true },

  'gallery.title': { label: 'Heading', value: 'Gallery' },
  'gallery.intro': { label: 'Introduction', value: 'One wall, seen whole and then up close. Choose a work to look longer.', long: true, optional: true },
  'gallery.description': { label: 'Description for search engines', value: 'The mural and its details, up close.', long: true, optional: true },
  'gallery.empty': { label: 'When there is nothing to show', value: 'The walls are bare for now. Works will hang here soon.', long: true },

  'join.title': { label: 'Name of the page', value: 'Join and contact', hint: 'Shown in the browser tab.' },
  'join.description': { label: 'Description for search engines', value: 'Write to RAU-PAM, offer your time or make a pledge. Every message adds one strip to a shared cloth.', long: true, optional: true },
  'join.category_label': { label: 'Question above the choices', value: 'What is this about?' },
  'join.category_hint': { label: 'Note under the choices', value: 'Your choice decides the colours of your strip.', optional: true },
  'join.name_label': { label: 'Name field', value: 'Full name' },
  'join.email_label': { label: 'Email field', value: 'Email' },
  'join.phone_label': { label: 'Phone field', value: 'Phone (optional)' },
  'join.phone_hint': { label: 'Note under the phone field', value: 'Only used to confirm by SMS that your message arrived. Leave it empty if you would rather not.', long: true, optional: true },
  'join.sms_consent': { label: 'Permission to send an SMS', value: 'Yes, confirm to this number by SMS', hint: 'People tick this before any text is sent. Keep it clear that they are agreeing to an SMS.' },
  'join.message_label': { label: 'Message field', value: 'Your message' },
  'join.button': { label: 'Send button', value: 'Add your thread' },
  'join.privacy': { label: 'Note under the button', value: 'We store what you send so that somebody can reply, and only administrators can read it.', long: true },
  'join.privacy_link': { label: 'Privacy link', value: 'How your details are used', hint: 'Opens the page “About this site”, which you can edit under Content.' },
  'join.count': { label: 'Under the cloth', value: '{strips} so far. Every message adds one.', vars: ['strips'], hint: '{strips} becomes “12 strips”.' },
  'join.count_none': { label: 'Under the cloth, before the first message', value: 'The loom is strung and nothing is woven yet. The first strip could be yours.', long: true },
  'join.thanks_first': { label: 'Thank you, to the first person', value: 'Thank you, {name}. Yours is the first strip on the loom.', long: true, vars: ['name'] },
  'join.thanks': { label: 'Thank you, to everybody else', value: 'Thank you, {name}. Your strip is joining the others.', long: true, vars: ['name'] },
  'join.thanks_next': { label: 'What happens next', value: 'Your message is now with the RAU-PAM administrators, who can reply to you at {email}.', long: true, vars: ['email'] },
  'join.thanks_private': { label: 'Privacy reminder', value: 'The strip carries your colours and nothing else. Your name and your words stay private.', long: true, optional: true },
  'join.again': { label: 'Button to write again', value: 'Write another message' },
  'join.contact_heading': { label: 'Contact details heading', value: 'Other ways to reach us' },
  'join.contact_email': { label: 'Email label', value: 'Email' },
  'join.contact_phone': { label: 'Phone label', value: 'Phone' },
  'join.contact_address': { label: 'Address label', value: 'Address' },
  'join.contact_social': { label: 'Social links label', value: 'Elsewhere' },

  'item.when': { label: 'Date of an event', value: 'When' },
  'item.where': { label: 'Place', value: 'Where' },
  'item.category': { label: 'Category', value: 'Category' },
  'item.published': { label: 'Date published', value: 'Published' },
  'item.tagged': { label: 'Tags', value: 'Tagged {tags}', vars: ['tags'] },
  'item.sample': { label: 'Mark on sample entries', value: 'Sample' },
  'item.all': { label: 'Filter that shows everything', value: 'All' },
  'item.none_in_category': { label: 'When a category is empty', value: 'Nothing in this category yet.' },
  'item.show_all': { label: 'Link out of an empty category', value: 'Show everything' },
  'item.document': { label: 'Document button', value: 'Download the document' },
  'item.link': { label: 'Outside link button', value: 'Open the link' },

  'footer.news_heading': { label: 'Newsletter heading', value: 'News by email' },
  'footer.news_field': { label: 'Email field', value: 'Email address' },
  'footer.news_consent': { label: 'Permission to send email', value: 'Email me news about the work. I can unsubscribe at any time.', long: true, hint: 'People tick this before they are added. Keep it clear that they are agreeing to emails.' },
  'footer.news_button': { label: 'Sign-up button', value: 'Sign up' },
  'footer.news_thanks': { label: 'After signing up', value: 'Thank you. Your address is on the list. Every email has a link to leave it.', long: true },
  'footer.copyright': { label: 'Copyright line', value: '© {year} {name}', vars: ['year', 'name'], optional: true },
  'footer.staff_link': { label: 'Link to the CMS', value: 'Staff sign in', optional: true, hint: 'Leave empty to hide it. The CMS stays at /admin.' },

  'unsubscribe.ask_heading': { label: 'Question', value: 'Stop our emails?' },
  'unsubscribe.ask_text': { label: 'Under the question', value: 'You will no longer get RAU-PAM updates by email. Replies to messages you send us are not affected.', long: true },
  'unsubscribe.button': { label: 'Button to stop', value: 'Unsubscribe' },
  'unsubscribe.keep': { label: 'Link to stay', value: 'Keep getting updates' },
  'unsubscribe.done_heading': { label: 'Heading afterwards', value: 'You are unsubscribed.' },
  'unsubscribe.done_text': { label: 'Text afterwards', value: 'We will not send you any more updates. If you change your mind, you can subscribe again at any time.', long: true },
  'unsubscribe.broken_heading': { label: 'Heading for a broken link', value: 'This link is incomplete.' },
  'unsubscribe.broken_text': { label: 'Text for a broken link', value: 'The address is missing the part that says which subscription to stop. Open the unsubscribe link again from one of our emails.', long: true },

  'missing.fallen': { label: 'Line that falls', value: 'This page fell apart.' },
  'missing.risen': { label: 'Line that stands', value: 'The rest still holds.' },
  'missing.text': { label: 'Explanation', value: 'There is nothing at this address. It may have moved, or the link may have a typing mistake in it.', long: true },
  'missing.button': { label: 'Button to the home page', value: 'Go to the home page', hint: 'Also used on the unsubscribe page.' },
} as const satisfies Record<`${keyof typeof WORD_GROUPS}.${string}`, Word>

/** The automatic messages. Only administrators can read these settings. */
export const MESSAGE_GROUPS = {
  confirm: { title: 'To the person who wrote to you', note: 'Email, and an SMS if they gave a number and ticked the box.' },
  welcome: { title: 'To a new subscriber' },
  announce: { title: 'To subscribers, when something is published', note: 'The subject, picture and summary come from the item itself.' },
  alert: { title: 'To your team, about a new message' },
  published: { title: 'To your team, when something is published' },
  reset: { title: 'To staff who forgot their password' },
} as const satisfies Record<string, WordGroup>

export const MESSAGES = {
  'confirm.subject': { label: 'Email subject', value: 'Your thread is in the cloth' },
  'confirm.heading': { label: 'Email heading', value: 'Your thread is in the cloth' },
  'confirm.body': { label: 'Email text', value: 'Dear {name},\n\nThank you for writing to {site}. Your message about “{category}” has reached us, and someone will read it.', long: true, vars: ['name', 'site', 'category'], hint: 'Leave an empty line between paragraphs.' },
  'confirm.button': { label: 'Email button', value: 'See the cloth' },
  'confirm.note': { label: 'Small print', value: 'If you did not send us a message, you can ignore this email.', long: true, optional: true },
  'confirm.no_name': { label: 'Used when we have no first name', value: 'friend' },
  'confirm.sms': { label: 'SMS', value: 'Thank you, {name}. {site} has your message and your thread is in the cloth. We will be in touch.', long: true, vars: ['name', 'site'] },
  'welcome.subject': { label: 'Subject', value: 'You are on the {site} list', vars: ['site'] },
  'welcome.heading': { label: 'Heading', value: 'You are on the list' },
  'welcome.body': { label: 'Text', value: 'Thank you for subscribing. We will write when there is something worth reading.', long: true, vars: ['site'] },
  'welcome.note': { label: 'Small print', value: 'If this was not you, use the link below and we will not write again.', long: true, optional: true },
  'announce.body': { label: 'Text when an item has no summary', value: 'There is something new from {site}.', long: true, vars: ['site'] },
  'announce.button': { label: 'Button', value: 'Read more' },
  'alert.subject': { label: 'Email subject and heading', value: 'New message: {category}', vars: ['category'] },
  'alert.button': { label: 'Email button', value: 'Open messages' },
  'alert.sms': { label: 'SMS', value: '{site}: a new message about {category} is waiting in the CMS.', long: true, vars: ['site', 'category'] },
  'published.subject': { label: 'Email subject', value: 'Published: {title}', vars: ['title'] },
  'published.body': { label: 'Email text', value: 'This is now public on the website.', long: true },
  'published.button': { label: 'Email button', value: 'View it on the site' },
  'published.sms': { label: 'SMS', value: '{site}: “{title}” is now public. {url}', long: true, vars: ['site', 'title', 'url'] },
  'reset.subject': { label: 'Subject', value: 'Reset your {site} password', vars: ['site'] },
  'reset.heading': { label: 'Heading', value: 'Choose a new password' },
  'reset.body': { label: 'Text', value: 'Someone asked to reset the password for this account. The link works once and expires in an hour.', long: true },
  'reset.button': { label: 'Button', value: 'Choose a new password' },
  'reset.note': { label: 'Small print', value: 'If you did not ask for this, ignore this email. Your password stays as it is.', long: true, optional: true },
} as const satisfies Record<`${keyof typeof MESSAGE_GROUPS}.${string}`, Word>

export type WordKey = keyof typeof WORDS
export type MessageKey = keyof typeof MESSAGES

export const maxLength = (word: Word) => (word.long ? 800 : 120)

/** Says what is wrong with a new wording, or nothing. */
export function wordProblem(word: Word, text: string): string | undefined {
  if (!text.trim()) return word.optional ? undefined : 'Write something here'
  if (text.length > maxLength(word)) return `Use ${maxLength(word)} characters or fewer`
  const unknown = [...text.matchAll(/\{(\w*)\}/g)].find(([, name]) => !word.vars?.includes(name!))
  if (unknown) return word.vars ? `${unknown[0]} is not available here. You can use ${word.vars.map((name) => `{${name}}`).join(', ')}` : `${unknown[0]} is not available here`
}

/** Puts the real values in place of the names in braces. */
export const fill = (text: string, values: Record<string, string | number> = {}) =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => (Object.hasOwn(values, name) ? String(values[name]) : whole))
