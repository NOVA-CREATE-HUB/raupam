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

### Public pages

| Address | What it shows |
| --- | --- |
| `/` | Home |
| `/about` | Mandate, structure, leadership pipeline, safeguards and leadership |
| `/work` | Our work, in four tabs: `?tab=pillars`, `economy`, `training` or `rituals` |
| `/work/pillars/<slug>` | One pillar, with its programmes and publications |
| `/programmes`, `/programmes/<slug>` | Programmes. Filters: `?pillar=` and `?level=` |
| `/publications`, `/publications/<slug>` | Publications. Filter: `?type=` |
| `/library`, `/library/<slug>` | The Library, in four tabs: `?tab=canon`, `film`, `field` or `mural` |
| `/join` | The four ways to join, with a picture of each, and the chapter finder. `?path=chapter`, `academy`, `fund` or `policy` opens the form of one |
| `/unsubscribe` | Leaving the newsletter |
| `/<slug>` | Any page made in the CMS, such as `/constitution`, `/privacy` and `/about-this-site` |

The CMS is under `/admin`. The earlier addresses `/story`, `/initiatives`, `/updates` and `/gallery`, and the pages under them, are permanently redirected by the server, so old links still work.

## Kinds of content

`backend/src/shared/kinds.ts` lists the 12 kinds of content, with their names and addresses, and the fixed lists of publication types, chapter levels, Library collections and join pathways. The server, the site and the CMS all import it, so a kind is named in one place. The [API reference](API.md#kinds-of-content) has the full table.

Three kinds keep their earlier names in code and in the database: `initiative` is a programme, `story` is a publication and `gallery` is a Library item.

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

The demonstration copy runs on Render with a live Supabase project. The automated tests do not use it. Resend and Arkesel are not connected there, so real email and SMS have not been tried. The checklist in the [deployment guide](DEPLOYMENT.md#11-check-the-site) covers these.

## Data model

| Table | Holds |
| --- | --- |
| `profiles` | Staff names and roles, linked to the sign-in account |
| `content_items` | All 12 kinds of content. `details` holds the fields that only one kind has, as JSON. `pillar_id` links a programme or publication to its pillar |
| `categories`, `tags` | Terms for grouping content |
| `content_categories`, `content_tags` | Which items use which terms |
| `site_settings` | One row for each settings section: wording, colours, fonts, pictures, menus, home sections, features, contact details, notification choices and message wording |
| `media` | Details of files in the library |
| `submissions` | Messages from the join form. `category` is the pathway, and `details` holds its answers |
| `subscribers` | Newsletter addresses, each with its own unsubscribe token |
| `communication_logs` | Every email and SMS: sent, simulated, failed or unconfirmed |
| `activity_logs` | What staff did, and when |

All kinds of content share one table, so they share the same workflow, search and editor. Page sections and `details` are stored as JSON and validated by the API (`backend/src/services/details.ts`). A field that is missing or damaged is read as its default.

The migration `supabase/migrations/20261221184111_mandate_content.sql` added the new kinds, `details` and `pillar_id`. It only adds, so the version of the site before it keeps working on the new tables. The database itself checks that `pillar_id` points to a pillar. If a pillar is deleted, its programmes and publications stay and lose the link.

Uploaded files go in a public Supabase Storage bucket named `media`. The migration creates it. Only the server can write to it.

### Bringing an older database up to date

A new database gets the whole site from `npm run seed -w backend`. A database that was in use before the mandate content needs one script, after the migration:

```sh
npm run mandate -w backend -- --dry-run
npm run mandate -w backend
```

The first command only says what would change. The script works on the Supabase project in `backend/.env`, or on the local database when there is none, and prints which one. It:

- archives the earlier sample items. It deletes no content
- puts the earlier pictures in the Library's mural collection, and marks the notes about the emblem as the type "Note"
- adds the pillars, engines, economic layers, sector priorities, training modules, rituals, canon entries, sample programmes and publications, and the Constitution and privacy pages. An address that is already in use is left alone
- removes saved settings that still equal the old defaults, so that the new defaults apply. Settings that somebody edited are kept and listed

Add `--fields` to also reset, inside edited settings, the single fields that still hold the old default. It is safe to run the script again. It stops, and changes nothing, if the migration has not been applied.

## Settings

Each settings section is one row in `site_settings`, checked by its own Zod schema in `backend/src/services/settings.ts`.

| Kind | Sections |
| --- | --- |
| Public | `brand`, `hero`, `sections`, `features`, `theme`, `pictures`, `words`, `story` (the About page), `symbol`, `rhythm`, `navigation`, `join`, `contact`, `social`, `seo`, `notice` |
| Private | `notifications`, `messages` |

- **Wording.** The original wording of the site and of the automatic messages is kept in code, in `backend/src/shared/words.ts`. The site and the server both use it. The database holds only the sentences that staff have changed, so a new sentence in a later version shows its original wording until somebody changes it.
- **Links to pages.** `GET /api/site-settings` leaves out links of the menu, and blanks the labels of buttons and footer links, whose page is not published. What is saved does not change, and `GET /api/admin/settings` shows it as it is. When an item gets a new address, the saved links to it are changed too. See `backend/src/services/links.ts`.
- **Tolerant reading.** Saved settings are read field by field. A field that is missing or no longer valid gets its default, and old fields are ignored, so a new version can add fields without a migration.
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
- Only one published publication is the flagship. Publishing another one as the flagship takes the mark off the first. A draft changes nothing.
- Addresses used by the site itself cannot be used for a page: `about`, `work`, `programmes`, `publications`, `library`, `join`, `unsubscribe`, the earlier `story`, `initiatives`, `updates` and `gallery`, `admin`, `preview`, `api`, `uploads`, `images`, `assets`, `fonts`, `robots` and `sitemap`.
- Dates of events are shown on the site in Accra time (GMT). Staff type them in the time zone of their own computer, which the CMS shows beside the field.

Changes to published content and settings are live as soon as they are saved. There is no build step, and no answer of the API is cached. A public page that is already open looks for changes when the visitor comes back to its tab. Otherwise it shows them after a reload.

## Join form and safeguards

The join page has four pathways: a chapter, the Leadership Academy, the Cooperative Fund, and policy, partnership or press. Each has its own fields, listed in the [API reference](API.md#join-pathways). The server checks these rules, whatever the browser sends:

- An applicant under 18 must give the name and email address of a parent or guardian, and confirm that they agree. The address must differ from the applicant's own.
- People who said they are under 18 are left out of announcements, and of any staff email or SMS to more than one person. Neither the join form nor the newsletter field at the foot of the site adds them to the newsletter. The field gives its usual answer, so it does not reveal anything about the address.
- The Cooperative Fund form registers interest only. It refuses fields for amounts, payment or bank details.
- Everybody must agree that their details are kept in order to reply.

The form does not check that the guardian's address belongs to a guardian. Staff do that when they reply.

## Notifications and duplicate protection

| Event | Who hears about it | Default |
| --- | --- | --- |
| Someone sends a message | The sender, by email | On |
| Someone sends a message and agrees to SMS | The sender, by SMS | On |
| Someone sends a message | Staff, by email | On, once an address is set |
| Someone sends a message | Staff, by SMS | Off |
| Something is published for the first time | Staff, by email or SMS | Off |
| A programme or publication is published for the first time | Subscribers, by email | Off. Never for samples |
| Someone subscribes | The subscriber, by email | On |

Each message is protected against being sent twice:

1. Before sending, the server writes a row in `communication_logs` with a unique key, such as this item and this subscriber. If the key already exists, the message is skipped.
2. If the provider refuses, the row is marked failed and may be tried again.
3. If the answer is unclear, for example after a timeout, an email can be retried within 23 hours. Resend receives the same key, so it can recognise the repeat. An SMS is not repeated, because the SMS service is not given such a key.
4. If the server stops halfway, the row stays "Unconfirmed" and that message is not sent again. We chose a missed message over a repeated one.

**Announcements to subscribers continue after an outage or a restart.** Every five minutes, and when the server starts, it looks at programmes and publications published in the last 23 hours. If the switch is on, it sends the email to every subscriber who has not had it yet. It leaves out people who signed up after the item was published, and addresses that the provider refused. After three failures in a row it stops for that round and tries again later. If the server stops after publishing but before the first email of an announcement is recorded, that announcement is not sent.

Other limits:

- Automatic SMS goes only to Ghanaian (+233) numbers that gave consent. An SMS is at most 480 characters.
- A person gets at most one thank-you email and one thank-you SMS every 10 minutes, and one welcome email a day.
- Staff can send to at most 100 people in one request. The CMS sends a longer list in groups of 100, one after the other, while the page stays open.
- News emails skip people who unsubscribed, and people who said on the join form that they are under 18. Each one has an unsubscribe link and a `List-Unsubscribe` header.
- Without provider keys, messages are logged as `simulated`. In development the server prints them. In production it only logs that nothing was sent, so no personal details reach the log.

## Security

- **Keys.** The service role key and the provider keys are read only by the server. The browser receives only the Supabase public key, which cannot change anything (see [Direct access to the database](#direct-access-to-the-database)).
- **Input.** Every request body is validated with Zod. Link addresses are checked against an allow-list, so `javascript:` links are refused. Markdown is shown without raw HTML.
- **Headers.** Helmet sets a content security policy: scripts only from the site itself, and frames only from the site, YouTube (no-cookie) and Vimeo. Styles allow inline values, which the interface needs.
- **Rate limits, for each address.** Public forms: 5 in 10 minutes. Sign-in and password reset on the server: 10 in 15 minutes. The whole API: 300 a minute. Pages, `robots.txt` and the sitemap: 600 a minute. With Supabase, sign-in goes straight to Supabase and its own limits apply. The server counts addresses correctly only when `TRUST_PROXY` is right: see the [deployment guide](DEPLOYMENT.md#7-set-trust_proxy).
- **Spam.** Public forms have a hidden field that people do not see. A form that fills it in is quietly ignored.
- **Uploads.** The server identifies a file by its first bytes, not by its name. Images are re-encoded to WebP at no more than 2400 pixels wide, and files get random names. The limit is 25 MB. A file that content or settings still use cannot be deleted.
- **Privacy.** The newsletter and password forms give the same answer whether or not an address is known. The request log leaves out query strings, which can hold tokens. The cloth shown after a request is sent exposes only a pattern number and a pathway for each message, never names or text.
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
- People who ask their device for less motion see the finished state of each effect. Administrators can also switch off each effect, or all animations at once: the words and pictures stay, without the movement.

The browser tests in `e2e/a11y` run the axe checker on the public pages and the CMS screens, in both themes. Automated checks find only some problems. The site has not been tested by people who use assistive technology.

## Performance

- Pages load when they are needed. The CMS and the Supabase sign-in library are not part of what a visitor downloads.
- Fonts other than the original two load only when they are chosen in the CMS.
- Artwork is served as WebP in several sizes.
- Built files have a content hash in their name and are cached for a long time. Responses are compressed.
- The interactive artwork is written for this project with WebGL, canvas and the DOM, without a 3D or physics library. Drawing pauses when it is off screen.

The main JavaScript file is about 515 kB (169 kB compressed). The CMS text editor is in a separate file of about 493 kB (156 kB compressed), loaded only in the CMS. We have not measured the site on real networks or devices.

## Known limits

- **Email and SMS not yet run with live services.** See [The local database](#the-local-database).
- **Rate limits are kept in memory.** They reset on restart, and each server counts separately.
- **Scheduling needs a running server.** If the host puts the server to sleep, an item is published when it wakes. An announcement whose item was published more than 23 hours before the server wakes is not sent.
- **The site needs JavaScript.** The server sends page titles and share details, but not the page text.
- **No version history.** A saved change replaces the old text, and deleted content cannot be restored from the CMS. Use database backups. In Settings, staff can bring back the supplied wording, colours and pictures.
- **Not everything is editable.** Form error messages, the choices in the lists of the join form, the messages shown when the settings cannot load, the CMS's own labels and the artwork layers of the emblem that comes apart are fixed in code. The [CMS guide](CMS-GUIDE.md#what-cannot-be-changed-in-the-cms) lists them.
- **Media library.** The CMS lists the newest 1,000 files. Uploads are held in memory while they are processed.
- **Password reset emails** come from Supabase when Supabase is connected, not from Resend, so the CMS wording for that email is used only with the local database. New staff are not emailed their temporary password.
- **No visitor statistics.** The site has no analytics.

## Tests

| Command | Scope |
| --- | --- |
| `npm test` | API tests on a temporary PGlite database: workflow, roles, conflicts, settings, uploads, messaging, announcements, database access rules, production start rules, page metadata, and the Supabase store against a fake server |
| `npm run test:e2e` | Browser tests with Playwright and Google Chrome, in four parts: `layout`, `site`, `a11y` and `cms`. Run one with `npm run test:e2e -- --project=cms` |
| `npm run typecheck` | TypeScript in both workspaces |

## Test, then deploy

`.github/workflows/deploy.yml` is set up to run on every push to `main` and on every pull request. The first job checks types, runs the API tests, builds the site and runs the browser tests. The second job runs only for `main`, and only if the first one passed. It asks Render to deploy that exact commit, through the deploy hook in the GitHub secret `RENDER_DEPLOY_HOOK`. The workflow does not run database migrations. At the time of writing it has not run yet. How to set it up is in the [deployment guide](DEPLOYMENT.md#test-then-deploy).
