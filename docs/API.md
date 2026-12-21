# API contract

Base path `/api`. JSON in and out. Staff send `Authorization: Bearer <token>`.

- One record: the object itself. A list: `{ "items": [...], "count": <total matching> }`. Deleted: `204`.
- Every error: `{ "error": "message fit to show a person", "fields"?: { "field.name": "problem" } }`.
- Codes: 400 invalid, 401 not signed in, 403 role not allowed, 404 missing, 409 duplicate or in use, 429 rate limited, 500, 503 (staff routes: the sign-in service cannot be reached, so keep the session and offer to try again).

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

## Public

| Route | Notes |
|---|---|
| `GET /health` | `{status, uptime}` |
| `GET /site-settings` | `Settings` (public sections only) |
| `GET /content?type&category&tag&q&limit&offset` | `category` and `tag` are slugs. Published only. Featured first, then `sort_order`, then newest |
| `GET /content/:slug` | One published item (staff may read any status) |
| `GET /categories`, `GET /tags` | `Category[]` / `Tag[]` as a list, each with `usage` (number of items; published only for visitors) |
| `GET /cloth` | `{ total, threads: [{seed, category}] }`. Oldest first, at most 160. No personal data |
| `POST /submissions` | `{full_name, email, phone?, category, message, sms_consent, website: ""}` gives 201 `{thread: {seed, category} or null}`. SMS is sent only with `sms_consent` |
| `POST /newsletter` | `{email, consent: true, website: ""}` gives `{ok: true}` whether or not already subscribed |
| `POST /newsletter/unsubscribe` | `{token}` gives `{ok: true}`. The emailed link is `/unsubscribe?token=…` |

`website` is a honeypot: hide it from people and send it empty.

One person gets at most one thank-you email and one thank-you text every ten minutes, and one newsletter welcome a day, however often their address is typed in.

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
| `GET /admin/content?type&status&category&tag&author&q&sort&direction&limit&offset` | staff | Any status. `sort`: `updated_at` (default), `title`, `published_at`, `status`; `direction`: `asc`/`desc`. `q` searches title and summary |
| `GET /admin/content/:id` | staff | |
| `POST /content` | staff | Writable fields of `ContentItem`, plus `category_ids: string[]`, `tag_ids: string[]`. A blank `slug` is made from the title. `author_id` defaults to the sender |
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
| `GET /submissions?status&category&q&limit&offset` | Archived ones are left out unless `status=archived` |
| `PATCH /submissions/:id` | `{status}`: `new` (unread), `reviewed` (read), `contacted`, `archived` |
| `DELETE /submissions/:id` | |
| `GET /submissions/export.csv` | Headings, status words and dates as people read them. Times are GMT |
| `GET /subscribers?status&q&limit&offset` | |
| `PATCH /subscribers/:id` | `{status}` |
| `DELETE /subscribers/:id` | |
| `GET /subscribers/export.csv` | As above |
| `POST /comms/send-email` | `{recipients, subject, message, idempotency_key}` gives `{sent, failed, simulated, skipped}`. At most 100 recipients |
| `POST /comms/send-sms` | `{recipients, message, idempotency_key}` gives the same. At most 480 characters |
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
