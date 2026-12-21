# API contract

Base path `/api`. JSON in and out. Staff send `Authorization: Bearer <token>`.

- One record: the object itself. A list: `{ "items": [...], "count": <total matching> }`. Deleted: `204`.
- Every error: `{ "error": "message fit to show a person", "fields"?: { "field.name": "problem" } }`.
- Codes: 400 invalid, 401 not signed in, 403 role not allowed, 404 missing, 409 duplicate or in use, 429 rate limited, 500, 503 (staff routes: the sign-in service cannot be reached, so keep the session and offer to try again).
- Every answer has `Cache-Control: no-store`, so nothing between the server and the reader keeps an old copy.

## Roles

| | editor | admin | super_admin |
|---|---|---|---|
| Write drafts, submit for approval, edit own or others' `draft`/`pending` items | yes | yes | yes |
| Publish, schedule, archive, delete content; edit published items | | yes | yes |
| Upload and choose media | yes | yes | yes |
| Edit or delete media; categories and tags; messages; subscribers; sending email and SMS | | yes | yes |
| Site settings: wording, colours, pictures, features, messages | | yes | yes |
| Team and roles | | | yes |

Content status: `draft`, `pending` (awaiting approval), `published`, `scheduled` (needs a future `scheduled_for`), `archived`.
Only `published` items are public. The server publishes due scheduled items every 30 seconds and on start.

## Kinds of content

Every item is a `ContentItem` with a `type`. The list of kinds, their names and their addresses are in `backend/src/shared/kinds.ts`, which the server, the site and the CMS all use.

| `type` | Name on the site and in the CMS | Address |
|---|---|---|
| `page` | Page | `/<slug>` |
| `initiative` | Programme | `/programmes/<slug>` |
| `story` | Publication | `/publications/<slug>` |
| `gallery` | Library item | `/library/<slug>` |
| `pillar` | Pillar | `/work/pillars/<slug>` |
| `engine` | Production engine | `/work#<slug>` |
| `economic_layer` | Economic layer | `/work#<slug>` |
| `decade` | Sector priority | `/work#<slug>` |
| `module` | Training module | `/work#<slug>` |
| `ritual` | Ritual | `/work#<slug>` |
| `chapter` | Chapter | `/join#<slug>` |
| `canon` | Canon entry | `/library#<slug>` |

The first five have a page of their own. The others are shown as part of a page. The names `initiative`, `story` and `gallery` are older than the names people see. They were kept so that existing data still works.

### `details`

Each item has a `details` object. Its shape depends on the `type` and is checked in `backend/src/services/details.ts`.

| `type` | `details` |
|---|---|
| `initiative` | `level`: empty, `continental`, `national`, `campus` or `high_school` |
| `story` | `kind`: `position_paper`, `annual_report`, `policy_blueprint`, `congress_news` or `note` (default); `flagship`: boolean |
| `gallery` | `collection`: `film`, `field` or `mural` (default) |
| `pillar` | `number`: 1 to 12, required; `mission`, `deployment`, `metric`: text; `structures`: up to 20 lines |
| `engine` | `purpose`, `metric`: text; `institutions`, `outputs`: lists |
| `decade` | `decade`: text, such as "First decade"; `sectors`: list |
| `module` | `purpose`: text; `contents`: list |
| `chapter` | `level`: `national` (default), `campus` or `high_school`; `country`; `contact_email` |
| `page`, `economic_layer`, `ritual`, `canon` | `{}`. The title is the name and the summary is the description. The PDF of a canon entry is its `media_url` |

- An answer always has every field for its type. A field that is missing or damaged in the database gets its default.
- When you save, send only the fields that change. They are laid over the stored ones. Unknown fields are dropped.
- A problem is reported as `fields["details.<field>"]`, for example `details.number`.
- Changing the `type` starts `details` again from the defaults.

### Pillars

- `pillar_id` links a programme or a publication to a pillar. `null` removes the link. On any other type, or with an id that is not a pillar, the answer is 400 with `fields.pillar_id`.
- Answers also carry `pillar`: `{id, slug, title, number}` or `null`. Visitors get it only when the pillar is published.
- A pillar's `sort_order` is set from its `number`.
- A pillar that programmes or publications belong to cannot be changed to another type.

### The flagship

At most one published publication is the flagship. When a publication with `details.flagship: true` is published, at once or on schedule, the mark comes off the one that had it. A draft can hold the mark without changing the site.

## Public

| Route | Notes |
|---|---|
| `GET /health` | `{status, uptime}` |
| `GET /site-settings` | `Settings` (public sections only) |
| `GET /content?type&category&tag&pillar&kind&collection&q&limit&offset` | Published only. `category` and `tag` are slugs, `pillar` is an id or a slug, `kind` is a publication type and `collection` a Library collection. An unknown category, tag or pillar gives an empty list. `limit` is 1 to 200, default 100. Featured first, then `sort_order`, then newest |
| `GET /content/:slug` | One published item (staff may read any status) |
| `GET /categories`, `GET /tags` | `Category[]` / `Tag[]` as a list, each with `usage` (number of items; published only for visitors) |
| `GET /cloth` | `{ total, threads: [{seed, category}] }`. `category` is the place of the pathway in the list below, from 0. Oldest first, at most 160. No personal data |
| `POST /submissions` | The join form. See [Join pathways](#join-pathways) |
| `POST /newsletter` | `{email, consent: true, website: ""}` gives `{ok: true}` whether or not already subscribed |
| `POST /newsletter/unsubscribe` | `{token}` gives `{ok: true}`. The emailed link is `/unsubscribe?token=…` |

`website` is a honeypot: hide it from people and send it empty.

### Join pathways

`POST /submissions` takes one flat object and gives 201 `{thread: {seed, category}}`. `thread` is `null` when the honeypot was filled.

Every pathway:

| Field | Rule |
|---|---|
| `pathway` | Required: `chapter`, `academy`, `fund` or `policy` |
| `full_name`, `email`, `country`, `message` | Required |
| `phone`, `sms_consent` | Optional. An SMS is sent only with `sms_consent` |
| `consent` | Required, `true`: the person agrees that the details are kept in order to reply |
| `newsletter` | Optional. Signs the person up for news. Ignored for somebody under 18, and while the newsletter is switched off |
| `website` | The honeypot, empty |

And for each pathway:

| `pathway` | More fields |
|---|---|
| `chapter` | `school`; `level`: `high_school`, `undergraduate` or `postgraduate`; `under_18`; `guardian_name`, `guardian_email`, `guardian_consent` |
| `academy` | `track`: `statecraft`, `technology`, `economics`, `policy` or `culture`; `stage`: text |
| `fund` | `interests`: 1 to 3 of `cooperative_fund`, `diaspora_network`, `venture_studio` |
| `policy` | `organisation`; `request`: `model_law`, `policy_advisory`, `media_accreditation` or `partnership` |

Safeguards, all checked by the server:

- **Under 18.** With `under_18: true`, the guardian's name, an email address that is not the applicant's own, and `guardian_consent: true` are required. Otherwise the answer is 400. Guardian details sent for an adult are not stored.
- **No marketing to people under 18.** They are not added to the newsletter from this form. Announcements, and any staff email or SMS to more than one person, skip them. A reply to one person is still sent.
- **No money.** The `fund` pathway refuses any field that is not listed here, with 400 and `fields.form`, so amounts and bank details cannot be sent as fields. The other pathways drop unknown fields.

One person gets at most one thank-you email and one thank-you text every ten minutes, and one newsletter welcome a day, however often their address is typed in.

### Old addresses

The server answers the site's earlier addresses with a permanent redirect (301) and keeps the query string:

| Old | New |
|---|---|
| `/story` | `/about` |
| `/initiatives`, `/initiatives/<slug>` | `/programmes`, `/programmes/<slug>` |
| `/updates`, `/updates/<slug>` | `/publications`, `/publications/<slug>` |
| `/gallery`, `/gallery/<slug>` | `/library?tab=mural`, `/library/<slug>` |

## Session

With Supabase configured, the browser signs in, resets passwords and refreshes tokens through Supabase directly. These three exist only for the local database:

| Route | Notes |
|---|---|
| `POST /auth/login` | `{email, password}` gives `{token}` |
| `POST /auth/forgot` | `{email}` gives `{ok: true}` always. Link: `/admin/reset?token=…` |
| `POST /auth/reset` | `{token, password}` gives `{ok: true}` |

| Route | Role | Notes |
|---|---|---|
| `GET /auth/me` | staff | `Profile` |
| `PATCH /auth/me` | staff | `{full_name}` |

## Content (staff)

| Route | Role | Notes |
|---|---|---|
| `GET /admin/content?type&status&category&tag&pillar&kind&collection&author&q&sort&direction&limit&offset` | staff | Any status. `sort`: `updated_at` (default), `title`, `published_at`, `status`; `direction`: `asc`/`desc`. `q` searches title and summary |
| `GET /admin/content/:id` | staff | |
| `POST /content` | staff | Writable fields of `ContentItem`, plus `category_ids: string[]`, `tag_ids: string[]`. `details` and `pillar_id` are described above. A blank `slug` is made from the title. `author_id` defaults to the sender |
| `PUT /content/:id` | staff | Any subset. Send `expected_updated_at` to get a 409 if someone else saved in between |
| `POST /admin/content/bulk` | admin | `{ids, action: "publish" or "draft" or "archive" or "delete"}` gives `{changed}` |
| `DELETE /content/:id` | admin | |
| `POST /categories`, `PUT /categories/:id` | admin | `{name, slug?, description?}` |
| `DELETE /categories/:id?reassign_to=<id>` | admin | 409 while in use, unless `reassign_to` moves its items first |
| `POST /tags`, `PUT /tags/:id`, `DELETE /tags/:id?reassign_to=` | admin | As above, `{name, slug?}` |

`sections` is for pages only: an array of `Section` (see `frontend/src/lib/types.ts`), shown after `body`.
A draft may hold unfinished sections. Publishing or scheduling one answers 400 with `fields` such as `sections.2.images.0.url`.

## Media (staff)

| Route | Role | Notes |
|---|---|---|
| `GET /media` | staff | newest first |
| `POST /media` | staff | multipart: `file`, and optional `title`, `alt`, `credit`, `folder`. 25 MB. Images, MP4, WebM, PDF. Images become WebP |
| `PUT /media/:id` | admin | `{title, alt, credit, folder}` |
| `DELETE /media/:id` | admin | 409 while content uses it |

## People and messages (admin)

| Route | Notes |
|---|---|
| `GET /submissions?status&category&q&limit&offset` | `category` is the pathway. Archived ones are left out unless `status=archived`. The answers to the pathway's own questions are in `details` |
| `PATCH /submissions/:id` | `{status}`: `new` (unread), `reviewed` (read), `contacted`, `archived` |
| `DELETE /submissions/:id` | |
| `GET /submissions/export.csv` | Includes the country and the answers. Headings, status words and dates as people read them. Times are GMT |
| `GET /subscribers?status&q&limit&offset` | |
| `PATCH /subscribers/:id` | `{status}` |
| `DELETE /subscribers/:id` | |
| `GET /subscribers/export.csv` | As above |
| `POST /comms/send-email` | `{recipients, subject, message, idempotency_key, broadcast?}` gives `{sent, failed, simulated, skipped}`. At most 100 recipients. `broadcast: true` marks an announcement: without it, a message to one person counts as a reply, which also goes to people who unsubscribed or are under 18 |
| `POST /comms/send-sms` | `{recipients, message, idempotency_key, broadcast?}` gives the same. At most 480 characters |
| `GET /comms/logs?channel&status&limit&offset` | `CommunicationLog` list |

`idempotency_key`: a UUID made when the form opens. Sending the same key twice never delivers twice (`skipped` counts those).
`simulated` means no provider key is configured: the message was printed to the server console and not sent. In production the console only says that nothing was sent.

## Dashboard, settings and team

| Route | Role | Notes |
|---|---|---|
| `GET /stats?days=7,30,90` | staff | One of the three. `Stats` |
| `GET /activity?limit&offset` | staff | `Activity` list, newest first |
| `GET /admin/settings` | admin | `Settings` plus `notifications` and `messages` |
| `PUT /site-settings` | admin | `{key, value, previous?}`. Replaces that whole section, returns what `GET /admin/settings` returns. `previous` is the section as `GET /admin/settings` gave it when the form opened: if it has changed since, the answer is 409 and nothing is saved. Without it, the save always goes through |
| `GET /team` | admin | `Profile` list (used for author filters) |
| `POST /team` | super_admin | `{email, full_name, password, role}`. An address that has an account but no CMS profile is added with the new password. 409 if it already has a profile |
| `PATCH /team/:id`, `DELETE /team/:id` | super_admin | `{role}`. Nobody can change or remove their own account |

### Settings sections

`PUT /site-settings` takes one of these as `key`. The shape of each is checked in `backend/src/services/settings.ts`.

| Key | Holds |
|---|---|
| `brand` | `name`, `full_name`, `strapline`, `tagline`, `motto`, `logo_url`, `favicon_url`, `default_theme` |
| `hero` | The opening of the home page |
| `sections` | `counts`, `engines`, `pillars`, `rhythm`, `publications`, `symbol`, `join` (on or off), and their `order` |
| `rhythm` | `heading`, `intro`, `current` (0 for none, or 1 to 4), and four `quarters`, each `{label, title, body}` |
| `symbol` | `heading`, and `body` in Markdown |
| `story` | The About page: `heading`, `intro` (Markdown), `roles`, `shift`, `structure`, `pipeline`, `supports`, `safeguards`, `leadership` |
| `join` | `heading`, `intro`, `pathways` (a `label` and `description` for each of the four), `fund_notice`, `chapters_empty` |
| `navigation` | 1 to 8 menu links, and the menu button |
| `features`, `theme`, `pictures`, `words`, `contact`, `social`, `seo`, `notice` | Effects and features, colours and fonts, pictures, wording, contact details, social links, search and sharing, the sample notice |
| `notifications`, `messages` | Private: only `GET /admin/settings` returns them |

Stored sections are read field by field. A field that is missing or no longer valid gets its default, and old fields are ignored.
