# Technical documentation

For engineers and judges. The [API reference](API.md) lists every address and the role it needs.

## Architecture

The project is one repository with two npm workspaces.

| Part | Built with | What it does |
| --- | --- | --- |
| `frontend` | React 19, Vite 8, Tailwind 4, TypeScript | The public site and the CMS |
| `backend` | Express 5, TypeScript | The API, publishing rules, email, SMS, uploads and scheduling |
| `supabase` | SQL migrations | Tables, constraints and row level security |

```
Browser
  |
  |-- pages and /api --> Express server --> Supabase database and storage
  |                           |
  |                           |-- Resend (email)
  |                           |-- Arkesel (SMS)
  |
  |-- staff sign-in ---> Supabase Auth
```

In production, one Express server sends the built site and answers the API. The browser reads and writes content through the API only. It talks to Supabase directly for two things: staff sign-in and showing uploaded files.

The site is a React app, but the server fills in the title, description, canonical address and Open Graph tags for each page before sending it. Unknown pages get a real 404 status. The server also produces `robots.txt` and `sitemap.xml`. This is in `backend/src/site.ts`. In production, the canonical address, the sitemap and `robots.txt` always use the first address in `CLIENT_URL`, never the `Host` header that a request sends.

Public pages: `/`, `/story`, `/initiatives`, `/updates`, `/gallery`, `/join`, `/unsubscribe`, one page for each published item, and any page made in the CMS at its own address, such as `/about-this-site`. The CMS is under `/admin`.

## The local database

If Supabase is not configured, the server starts [PGlite](https://pglite.dev), which is PostgreSQL running inside the Node process. It applies the same migration files as Supabase, and remembers which ones it has applied, so a folder made by an older version is brought up to date when the server starts. A small stub adds the parts that Supabase normally supplies: the `auth.users` table, the `auth.uid()` function and the three database roles.

We did this so that anyone can run and judge the project without an account. The server refuses to start this way when `NODE_ENV` is `production`.

All data access goes through one `Store` interface (`backend/src/store/types.ts`), with a local version and a Supabase version. The rest of the code does not know which one it is using.

**What running locally proves**

- The migrations apply to PostgreSQL, and the constraints hold.
- Queries, publishing rules, roles in the API, duplicate protection and scheduling work.
- The access rules for the public key. `backend/test/database.test.ts` signs in as each database role on PGlite and checks what it can read and change.

**What it does not prove**

- Supabase Auth and Supabase Storage. Locally, sign-in and file storage are simple stand-ins.
- That every query behaves the same through Supabase's API. The Supabase version of the store is tested against a fake server only.
- Delivery of real email or SMS.

At the time of writing, the application has not been run against a live Supabase project, Resend or Arkesel. The checklist in the [deployment guide](DEPLOYMENT.md#11-check-the-site) covers these.

## Data model

| Table | Holds |
| --- | --- |
| `profiles` | Staff names and roles, linked to the sign-in account |
| `content_items` | Initiatives, updates (type `story`), gallery items and pages |
| `categories`, `tags` | Terms for grouping content |
| `content_categories`, `content_tags` | Which items use which terms |
| `site_settings` | One row for each settings section: wording, colours, fonts, pictures, menus, home sections, features, contact details, notification choices and message wording |
| `media` | Details of files in the library |
| `submissions` | Messages from the join form |
| `subscribers` | Newsletter addresses, each with its own unsubscribe token |
| `communication_logs` | Every email and SMS: sent, simulated, failed or unconfirmed |
| `activity_logs` | What staff did, and when |

All four kinds of content share one table, so they share the same workflow, search and editor. Page sections are stored as JSON and validated by the API.

Uploaded files go in a public Supabase Storage bucket named `media`. The migration creates it. Only the server can write to it.

## Settings

Each settings section is one row in `site_settings`, checked by its own Zod schema in `backend/src/services/settings.ts`.

| Kind | Sections |
| --- | --- |
| Public | `brand`, `hero`, `sections`, `features`, `theme`, `pictures`, `words`, `story`, `navigation`, `join`, `contact`, `social`, `seo`, `notice` |
| Private | `notifications`, `messages` |

- **Wording.** The original wording of the site and of the automatic messages is kept in code, in `backend/src/shared/words.ts`. The site and the server both use it. The database holds only the sentences that staff have changed, so a new sentence in a later version shows its original wording until somebody changes it.
- **Colours and fonts.** The colours chosen in the CMS replace the values at the top of `frontend/src/styles.css` (see `frontend/src/lib/theme.ts`). `frontend/public/theme.js` keeps a copy from the last visit, so a returning visitor does not see the old colours flash first. The text colour on buttons is chosen for contrast: white, or near-black when white would be too faint. Emails use the light colours too.
- **Conflicts.** The CMS sends each section together with the version it loaded. If somebody else saved that section in between, the API answers 409 and nothing is saved. The CMS then asks which version to keep.

## Roles

| | Editor | Administrator | Super administrator |
| --- | --- | --- | --- |
| Write drafts and submit them for review | Yes | Yes | Yes |
| Upload files | Yes | Yes | Yes |
| Publish, schedule, archive and delete content | No | Yes | Yes |
| Manage categories, tags and media details | No | Yes | Yes |
| Read and answer messages, manage subscribers, send email and SMS | No | Yes | Yes |
| Change all site settings, including wording, colours, pictures and features | No | Yes | Yes |
| Add, change and remove staff | No | No | Yes |

The API enforces the roles. Middleware checks the role on every protected address. The publishing rules in `backend/src/services/content.ts` check what an editor may change. The server uses the service role key, so these are the checks that apply to everybody.

The CMS also hides what a role cannot do. That is for convenience and is not a security measure.

An account needs a profile as well as a sign-in. An account without a profile has no access to the CMS. Nobody can change their own role or remove themselves, and there is always at least one super administrator.

## Direct access to the database

The browser receives the Supabase public key, so anybody can use it to contact the database directly. The migration `supabase/migrations/20261221161005_harden_table_access.sql` limits what that key can do:

- Nobody can add, change or delete anything in a table with the public key, signed in or not. All writing goes through the API.
- The public key can read published content, categories, tags and public settings, and only the columns the site shows. It cannot see who wrote or changed an item.
- Profiles, messages, subscribers, media details, the delivery log and the activity log cannot be read with it at all.

The row level security policies from the first migration stay in place as a second lock. `backend/test/database.test.ts` checks all of this.

## Publishing workflow

```
Draft --> In review --> Published --> Archived
  |                        ^
  |-----> Scheduled -------|
```

- Editors save drafts and submit them. An administrator can publish from any state, and can move an item back to draft.
- A draft always saves, even with unfinished sections. Publishing checks the item first: images need descriptions, and buttons need both words and an address. The answer names each problem and the section it is in.
- A scheduled item needs a time in the future. The server checks every 30 seconds, and once when it starts. The update is conditional, so two servers cannot publish the same item twice.
- Each save includes the time the editor last loaded the item. If somebody else saved in between, the API answers 409 and the CMS asks which version to keep.
- Publishing several items at once checks all of them first. If one is not ready, none are published, and the answer names the items that are not finished.
- Addresses used by the site itself cannot be used for a page: `story`, `initiatives`, `updates`, `gallery`, `join`, `unsubscribe`, `admin`, `preview`, `api`, `uploads`, `images`, `assets`, `fonts`, `robots` and `sitemap`.
- Dates of events are shown on the site in Accra time (GMT). Staff type them in the time zone of their own computer, which the CMS shows beside the field.

Changes to published content and settings are live as soon as they are saved. There is no build step. A page that is already open needs a reload to show them.

## Notifications and duplicate protection

| Event | Who hears about it | Default |
| --- | --- | --- |
| Someone sends a message | The sender, by email | On |
| Someone sends a message and agrees to SMS | The sender, by SMS | On |
| Someone sends a message | Staff, by email | On, once an address is set |
| Someone sends a message | Staff, by SMS | Off |
| Something is published for the first time | Staff, by email or SMS | Off |
| An initiative or update is published for the first time | Subscribers, by email | Off. Never for samples |
| Someone subscribes | The subscriber, by email | On |

Each message is protected against being sent twice:

1. Before sending, the server writes a row in `communication_logs` with a unique key, such as this item and this subscriber. If the key already exists, the message is skipped.
2. If the provider refuses, the row is marked failed and may be tried again.
3. If the answer is unclear, for example after a timeout, an email can be retried within 23 hours. Resend receives the same key, so it can recognise the repeat. An SMS is not repeated, because the SMS service is not given such a key.
4. If the server stops halfway, the row stays "Unconfirmed" and that message is not sent again. We chose a missed message over a repeated one.

**Announcements to subscribers continue after an outage or a restart.** Every five minutes, and when the server starts, it looks at initiatives and updates published in the last 23 hours. If the switch is on, it sends the email to every subscriber who has not had it yet. It leaves out people who signed up after the item was published, and addresses that the provider refused. After three failures in a row it stops for that round and tries again later. If the server stops after publishing but before the first email of an announcement is recorded, that announcement is not sent.

Other limits:

- Automatic SMS goes only to Ghanaian (+233) numbers that gave consent. An SMS is at most 480 characters.
- A person gets at most one thank-you email and one thank-you SMS every 10 minutes, and one welcome email a day.
- Staff can send to at most 100 people in one request. The CMS sends a longer list in groups of 100, one after the other, while the page stays open.
- News emails skip people who unsubscribed. Each one has an unsubscribe link and a `List-Unsubscribe` header.
- Without provider keys, messages are logged as `simulated`. In development the server prints them. In production it only logs that nothing was sent, so no personal details reach the log.

## Security

- **Keys.** The service role key and the provider keys are read only by the server. The browser receives only the Supabase public key, which cannot change anything (see [Direct access to the database](#direct-access-to-the-database)).
- **Input.** Every request body is validated with Zod. Link addresses are checked against an allow-list, so `javascript:` links are refused. Markdown is shown without raw HTML.
- **Headers.** Helmet sets a content security policy: scripts only from the site itself, and frames only from the site, YouTube (no-cookie) and Vimeo. Styles allow inline values, which the interface needs.
- **Rate limits, for each address.** Public forms: 5 in 10 minutes. Sign-in and password reset on the server: 10 in 15 minutes. The whole API: 300 a minute. Pages, `robots.txt` and the sitemap: 600 a minute. With Supabase, sign-in goes straight to Supabase and its own limits apply. The server counts addresses correctly only when `TRUST_PROXY` is right: see the [deployment guide](DEPLOYMENT.md#7-set-trust_proxy).
- **Spam.** Public forms have a hidden field that people do not see. A form that fills it in is quietly ignored.
- **Uploads.** The server identifies a file by its first bytes, not by its name. Images are re-encoded to WebP at no more than 2400 pixels wide, and files get random names. The limit is 25 MB. A file that content or settings still use cannot be deleted.
- **Privacy.** The newsletter and password forms give the same answer whether or not an address is known. The request log leaves out query strings, which can hold tokens. The public cloth on the join page exposes only a pattern number and a category for each message, never names or text.
- **CSV exports.** Cells that a spreadsheet could run as a formula are made safe.
- **Local sign-in.** Passwords are hashed with scrypt and must be 10 to 72 characters. Sessions last 8 hours. Reset links last one hour and work once.
- **Outages.** If the sign-in service cannot be reached, the API answers 503 and the CMS keeps the session, instead of signing people out. On `SIGTERM` the server finishes open requests, for up to 10 seconds, before it stops.

## Accessibility

The target is WCAG 2.1 AA.

- Skip links, one main heading for each page, labelled fields, and focus that moves to the new page after navigation.
- Dialogs use the browser's `dialog` element, so focus stays inside and Escape closes them.
- An image needs a description before its content can be published.
- Status is shown with words and icons as well as colour. Charts in the CMS can be shown as a table.
- The colours are measured from the supplied logo: brown, rust, orange, yellow, green and the gold of the map, on a linen ground chosen for this project.
- With the original colours, white text on the rust buttons has a contrast of 5.9:1, and rust on linen has 5.2:1. The dark theme uses the logo's orange for accents, because rust is too dim on brown. Gold is for lines and small highlights only, because it is too light to read on linen.
- Administrators can change the colours. The CMS warns when a pair of colours falls below 4.5:1, but it does not stop them saving. After a change of colours, it is their responsibility that text stays readable.
- People who ask their device for less motion see the finished state of each effect. Administrators can also switch each effect off: its words and pictures stay, without the movement.

The browser tests in `e2e/a11y` run the axe checker on the public pages and the CMS screens, in both themes. Automated checks find only some problems. The site has not been tested by people who use assistive technology.

## Performance

- Pages load when they are needed. The CMS and the Supabase sign-in library are not part of what a visitor downloads.
- Fonts other than the original two load only when they are chosen in the CMS.
- Artwork is served as WebP in several sizes.
- Built files have a content hash in their name and are cached for a long time. Responses are compressed.
- The interactive artwork is written for this project with WebGL, canvas and the DOM, without a 3D or physics library. Drawing pauses when it is off screen.

The main JavaScript file is about 508 kB (167 kB compressed). The CMS text editor is in a separate file of about 496 kB (158 kB compressed), loaded only in the CMS. We have not measured the site on real networks or devices.

## Known limits

- **Not yet run with live services.** See [The local database](#the-local-database).
- **Rate limits are kept in memory.** They reset on restart, and each server counts separately.
- **Scheduling needs a running server.** If the host puts the server to sleep, an item is published when it wakes. An announcement whose item was published more than 23 hours before the server wakes is not sent.
- **The site needs JavaScript.** The server sends page titles and share details, but not the page text.
- **No version history.** A saved change replaces the old text, and deleted content cannot be restored from the CMS. Use database backups. In Settings, staff can bring back the supplied wording, colours and pictures.
- **Not everything is editable.** Form error messages, loading messages, the names that screen readers hear, the CMS's own labels and the artwork layers of the emblem that comes apart are fixed in code. The [CMS guide](CMS-GUIDE.md#what-cannot-be-changed-in-the-cms) lists them.
- **Media library.** The CMS lists the newest 1,000 files. Uploads are held in memory while they are processed.
- **Password reset emails** come from Supabase when Supabase is connected, not from Resend, so the CMS wording for that email is used only with the local database. New staff are not emailed their temporary password.
- **No visitor statistics.** The site has no analytics.

## Tests

| Command | Scope |
| --- | --- |
| `npm test` | API tests on a temporary PGlite database: workflow, roles, conflicts, settings, uploads, messaging, announcements, database access rules, production start rules, page metadata, and the Supabase store against a fake server |
| `npm run test:e2e` | Browser tests with Playwright and Google Chrome, in four parts: `layout`, `site`, `a11y` and `cms`. Run one with `npm run test:e2e -- --project=cms` |
| `npm run typecheck` | TypeScript in both workspaces |
