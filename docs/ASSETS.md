# Third-party assets and tools

This page lists what we did not make ourselves, and the tools we used. Package licences were read from the installed packages. The tables cover direct dependencies. `package-lock.json` lists every package, including the ones these depend on.

## Artwork

| File in `frontend/public/images` | What it is | Source |
| --- | --- | --- |
| `1b.png` | Emblem with the name and motto | Supplied by the organiser in the hackathon's Drive folder |
| `2b.png` | Horizontal logo | Supplied by the organiser, as above |
| `african unity in love.png` | The "African Union, Unity in Love" mural scene | Supplied by the organiser, as above |

**Please confirm the rights to the mural.** The supplied image has a small four-point sparkle near its bottom right corner. Some AI image generators add this kind of mark, so the image is probably AI-generated. We do not know how it was made or on what terms. Confirm with the organiser that it may be used in public before a real launch.

**The lettering in the mural is awaiting the owner's decision.** It reads "African Union – Unity in Love". The African Union is an existing organisation of African states, and this site is for the Real African Union – The Pan-African Mandate, so visitors could confuse the two. We have not altered the artwork. The descriptions and captions on the site name the Real African Union. Before a real launch, the owner should decide whether to keep the mural, have it changed or replace it.

The versions shown on the site are cropped so that the mark is not in them. The supplied file itself still carries it, and it is still in `frontend/public/images`, so anyone who knows its address can open it.

### Made from the supplied files

`frontend/scripts/build-images.mjs` makes these from the three files above. They are in `frontend/public/images/derived`.

- Smaller WebP versions of the emblem, logo, mural and street scene. The street scene is cropped at the bottom, which removes the strip of pavement with the four-point sparkle.
- Close-up crops of the mural, all clear of that corner.
- The sketch version of the mural, which is computed from the mural itself. Its brick is pieced together from patches of the real wall in the scene.
- The emblem separated into layers: cloth, continent and two figures. The outlines of the layers were traced for this project.
- The browser tab icons and the picture used when a page is shared.

In the emblem that comes apart, moving the layers uncovers parts of the cloth that the figures and the map hide in the original. Each of those holes is filled with the cloth's own weave, taken from another part of the emblem and turned to fit. This is an approximation of what the original hides, not part of the supplied artwork.

### Drawn for this project

The script also draws four covers, made for the first sample items. Three of them, `cover-map`, `cover-table` and `cover-chairs`, belong to samples that are now archived, and are still in the media library. They use the six colours measured from the logo and the linen ground.

| File in `frontend/public/images/derived` | What it shows |
| --- | --- |
| `cover-map.webp` | The map from the emblem on its own, as one flat shape. The part hidden behind the hands is filled in |
| `cover-table.webp` | A long table seen from above, under a woven runner |
| `cover-chairs.webp` | Two chairs of the same height, facing each other |
| `cover-colours.webp` | The six colours of the logo, side by side |

The site's brown, rust, orange, yellow, green and gold were measured from the supplied logo. The linen background and the lighter tints were chosen for this project. Administrators can change all of these colours in the CMS.

The cloth patterns on the site are drawn by code written for this project, in the manner of kente. They are not copies of named traditional patterns.

`frontend/public/grain.png` is a small texture laid over the public site. It is seeded random noise, drawn for this project by `frontend/scripts/build-grain.mjs`.

### Photographs on the join page

Four stock photographs stand beside the four ways to join. They illustrate each option. They do not show RAU-PAM's work, members or events, and nobody in them has endorsed it. They are used under the [Unsplash License](https://unsplash.com/license), which allows free use without a credit; the site credits them all the same.

| Option | Photograph | By |
|---|---|---|
| Chapter | [Students with open books](https://unsplash.com/photos/MUyq5MiVE2w) | Emmanuel Ikwuegbu |
| Leadership Academy | [A speaker in a full lecture hall](https://unsplash.com/photos/RfiBK6Y_upQ) | Miguel Henriques |
| Cooperative Fund | [Grain in cupped hands](https://unsplash.com/photos/s8Kzx7C6yqo) | Ali Mkumbwa |
| Policy, partnership or press | [A broadcaster at a microphone](https://unsplash.com/photos/Gy_G8PMkPSc) | Emmanuel Ikwuegbu |

`frontend/scripts/build-images.mjs` prints them in black and white. It turns the last one left to right and trims the third, so that the form does not cover the subject. The copies it starts from are in `frontend/scripts/photos`. An administrator can replace each picture, its description and its credit in **Settings**, **Pictures**.

### The emblem on dark grounds

`emblem-inverse-160.webp`, `emblem-inverse-480.webp` and `emblem-inverse-960.webp` are the supplied emblem with its dark brown turned to ivory. The cloth and the map keep their colours. The same script makes them.

No other stock photographs are used, and no picture is presented as a photograph of RAU-PAM's work or people.

## Fonts

All are served from the site itself, not from a font service. The site uses Cormorant Garamond and Plus Jakarta Sans unless an administrator chooses others in the CMS. The other four are loaded only when they are chosen.

| Font | Copyright | Package | Licence |
| --- | --- | --- | --- |
| Cormorant Garamond | 2015 The Cormorant Project Authors | `@fontsource/cormorant-garamond` 5.3.1 | SIL Open Font License 1.1 |
| Plus Jakarta Sans | 2020 The Plus Jakarta Sans Project Authors | `@fontsource-variable/plus-jakarta-sans` 5.3.1 | SIL Open Font License 1.1 |
| Playfair Display | 2017 The Playfair Display Project Authors | `@fontsource-variable/playfair-display` 5.3.1 | SIL Open Font License 1.1 |
| Lora | 2011 The Lora Project Authors | `@fontsource-variable/lora` 5.3.1 | SIL Open Font License 1.1 |
| Inter | 2016 The Inter Project Authors | `@fontsource-variable/inter` 5.3.2 | SIL Open Font License 1.1 |
| Source Sans 3 | Google Inc., as given in the package's licence file | `@fontsource-variable/source-sans-3` 5.3.2 | SIL Open Font License 1.1 |

## Libraries in the website

| Package | Version | Licence |
| --- | --- | --- |
| react, react-dom | 19.3.1 | MIT |
| react-router-dom | 7.18.8 | MIT |
| framer-motion | 15.0.3 | MIT |
| lucide-react (icons) | 1.94.0 | ISC |
| react-hook-form | 7.94.0 | MIT |
| @hookform/resolvers | 7.0.24 | MIT |
| zod | 4.6.7 | MIT |
| react-markdown | 10.1.0 | MIT |
| @tiptap/react, @tiptap/pm, @tiptap/starter-kit, @tiptap/markdown, @tiptap/extension-image, @tiptap/extension-placeholder | 3.35.3 | MIT |
| @supabase/supabase-js | 2.121.0 | MIT |

## Libraries in the server

| Package | Version | Licence |
| --- | --- | --- |
| express | 5.3.0 | MIT |
| express-rate-limit | 8.7.6 | MIT |
| helmet | 9.0.0 | MIT |
| compression | 1.8.2 | MIT |
| cors | 2.8.6 | MIT |
| multer | 2.5.0 | MIT |
| dotenv | 18.0.10 | BSD-2-Clause |
| resend | 6.50.0 | MIT |
| @supabase/supabase-js | 2.121.0 | MIT |
| zod | 4.6.7 | MIT |
| @electric-sql/pglite (local database) | 0.6.3 | Apache-2.0 |
| sharp (images) | 0.35.6 | Apache-2.0. It uses the libvips library, LGPL-3.0-or-later |

## Tools used to build and test

| Package | Version | Licence |
| --- | --- | --- |
| typescript | 7.1.2 | Apache-2.0 |
| vite | 8.4.5 | MIT |
| @vitejs/plugin-react | 6.3.1 | MIT |
| tailwindcss, @tailwindcss/vite | 4.3.5 | MIT |
| sharp (image script) | 0.35.6 | Apache-2.0 |
| tsx | 4.23.16 | MIT |
| concurrently | 9.2.5 | MIT |
| supabase (CLI) | 3.7.0 | MIT |
| @playwright/test | 1.66.1 | Apache-2.0 |
| @axe-core/playwright | 4.14.1 | MPL-2.0 |
| @types/react | 19.3.4 | MIT |
| @types/react-dom | 19.3.0 | MIT |
| @types/express | 5.0.6 | MIT |
| @types/compression | 1.8.1 | MIT |
| @types/cors | 2.8.19 | MIT |
| @types/multer | 2.3.0 | MIT |
| @types/node | 26.6.12 | MIT |

The browser tests also need Google Chrome.

## Outside services

| Service | Used for | Needed |
| --- | --- | --- |
| [Supabase](https://supabase.com) | Database, staff sign-in and uploaded files | For a live site. Not for local use |
| [Resend](https://resend.com) | Sending email | Optional. Without it, email is simulated |
| [Arkesel](https://arkesel.com) | Sending SMS | Optional. Without it, SMS is simulated |
| YouTube (no-cookie address) and Vimeo | Playing a video, if staff add a link to one | Optional |

Each has its own terms.

## AI tools

Claude Code, an AI coding tool made by Anthropic, was used to build this project. That includes code, tests, sample text and these documents.

The wording of the sample programmes and publications, and the notes about the emblem, were written for this project. They show how the site works, and are not statements about RAU-PAM's real work.

## Words supplied by the owner

The text about the mandate, the pillars, the engines, the leadership pipeline, the training modules and the rituals follows the mandate document supplied by the owner. The preamble of the Constitution was supplied by the owner too.
