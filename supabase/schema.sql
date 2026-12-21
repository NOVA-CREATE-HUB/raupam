-- Generated from supabase/migrations by "npm run db:schema". Edit the migrations, not this file.

-- RAU-PAM platform: tables, roles, row level security and the media bucket.

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------- tables

-- People who may use the CMS. A Supabase Auth account alone grants nothing;
-- it also needs a row here.
create table public.profiles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text not null unique,
  full_name  text not null default '',
  role       text not null default 'editor' check (role in ('super_admin', 'admin', 'editor')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (length(name) between 1 and 60),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '',
  created_by  uuid references public.profiles (user_id) on delete set null,
  updated_by  uuid references public.profiles (user_id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.tags (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique check (length(name) between 1 and 40),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  created_by uuid references public.profiles (user_id) on delete set null,
  updated_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Initiatives, updates, gallery items and pages share one table and one workflow.
create table public.content_items (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  type            text not null check (type in ('initiative', 'story', 'gallery', 'page')),
  status          text not null default 'draft'
                  check (status in ('draft', 'pending', 'published', 'scheduled', 'archived')),
  title           text not null check (length(title) between 1 and 200),
  summary         text not null default '',
  body            text not null default '',
  sections        jsonb not null default '[]'::jsonb,
  image_url       text not null default '',
  image_alt       text not null default '',
  media_url       text not null default '',
  location        text not null default '',
  event_date      timestamptz,
  is_featured     boolean not null default false,
  is_sample       boolean not null default false,
  sort_order      integer not null default 0,
  seo_title       text not null default '',
  seo_description text not null default '',
  author_id       uuid references public.profiles (user_id) on delete set null,
  scheduled_for   timestamptz,
  published_at    timestamptz,
  created_by      uuid references public.profiles (user_id) on delete set null,
  updated_by      uuid references public.profiles (user_id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint scheduled_items_have_a_date check (status <> 'scheduled' or scheduled_for is not null)
);

-- Deleting content removes its links. A category or tag in use cannot be deleted.
create table public.content_categories (
  content_id  uuid not null references public.content_items (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete restrict,
  primary key (content_id, category_id)
);

create table public.content_tags (
  content_id uuid not null references public.content_items (id) on delete cascade,
  tag_id     uuid not null references public.tags (id) on delete restrict,
  primary key (content_id, tag_id)
);

-- Rows with is_public = false hold operational settings such as alert phone numbers.
-- Never store a secret here.
create table public.site_settings (
  id         uuid primary key default gen_random_uuid(),
  key        text not null unique,
  value      jsonb not null default '{}'::jsonb,
  is_public  boolean not null default true,
  updated_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Messages from the public form. 'new' means unread.
create table public.submissions (
  id          uuid primary key default gen_random_uuid(),
  full_name   text not null check (length(full_name) between 1 and 120),
  email       text not null check (length(email) between 3 and 254),
  phone       text not null default '' check (length(phone) <= 20),
  category    text not null check (length(category) between 1 and 60),
  message     text not null default '' check (length(message) <= 4000),
  status      text not null default 'new' check (status in ('new', 'reviewed', 'contacted', 'archived')),
  sms_consent boolean not null default false,
  email_sent  boolean not null default false,
  sms_sent    boolean not null default false,
  updated_by  uuid references public.profiles (user_id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.subscribers (
  id                uuid primary key default gen_random_uuid(),
  email             text not null unique check (length(email) between 3 and 254),
  status            text not null default 'subscribed' check (status in ('subscribed', 'unsubscribed')),
  unsubscribe_token uuid not null unique default gen_random_uuid(),
  consented_at      timestamptz not null default now(),
  unsubscribed_at   timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- One row per message to one person. 'simulated' = no provider key was configured, so nothing
-- was sent. idempotency_key is claimed before sending, so a retry cannot send the same thing twice.
create table public.communication_logs (
  id                uuid primary key default gen_random_uuid(),
  channel           text not null check (channel in ('email', 'sms')),
  recipient         text not null,
  subject_or_type   text not null default '',
  event             text not null default 'manual',
  status            text not null check (status in ('pending', 'sent', 'failed', 'simulated')),
  idempotency_key   text unique,
  provider_response jsonb not null default '{}'::jsonb,
  created_by        uuid references public.profiles (user_id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table public.media (
  id         uuid primary key default gen_random_uuid(),
  path       text not null unique,
  url        text not null,
  kind       text not null check (kind in ('image', 'video', 'document')),
  title      text not null default '',
  alt        text not null default '',
  credit     text not null default '',
  folder     text not null default 'General',
  mime       text not null,
  size       integer not null default 0,
  width      integer,
  height     integer,
  created_by uuid references public.profiles (user_id) on delete set null,
  updated_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.activity_logs (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references public.profiles (user_id) on delete set null,
  actor_name  text not null default '',
  action      text not null,
  entity_type text not null,
  entity_id   uuid,
  summary     text not null default '',
  created_at  timestamptz not null default now()
);

create index content_items_public_idx  on public.content_items (type, status, sort_order);
create index content_items_updated_idx on public.content_items (updated_at desc);
create index content_items_due_idx     on public.content_items (scheduled_for) where status = 'scheduled';
create index content_categories_idx    on public.content_categories (category_id);
create index content_tags_idx          on public.content_tags (tag_id);
create index submissions_recent_idx    on public.submissions (created_at desc);
create index comm_logs_recent_idx      on public.communication_logs (created_at desc);
create index comm_logs_recipient_idx   on public.communication_logs (recipient, created_at desc);
create index activity_logs_recent_idx  on public.activity_logs (created_at desc);

do $$
declare name text;
begin
  foreach name in array array['profiles', 'categories', 'tags', 'content_items', 'site_settings',
                              'submissions', 'subscribers', 'communication_logs', 'media'] loop
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', name);
  end loop;
end $$;

-- ---------------------------------------------------------------- roles

-- SECURITY DEFINER so the policies on profiles do not recurse.
create function public.has_role(variadic allowed text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where user_id = auth.uid() and role = any (allowed));
$$;

create function public.is_staff() returns boolean language sql stable set search_path = '' as $$
  select public.has_role('super_admin', 'admin', 'editor');
$$;

create function public.is_admin() returns boolean language sql stable set search_path = '' as $$
  select public.has_role('super_admin', 'admin');
$$;

create function public.is_super_admin() returns boolean language sql stable set search_path = '' as $$
  select public.has_role('super_admin');
$$;

-- ---------------------------------------------------------------- row level security
-- The API uses the service role and checks roles itself. These policies are the second lock,
-- for anyone who calls Supabase directly with the public key.

do $$
declare name text;
begin
  foreach name in array array['profiles', 'categories', 'tags', 'content_items', 'content_categories',
                              'content_tags', 'site_settings', 'submissions', 'subscribers',
                              'communication_logs', 'media', 'activity_logs'] loop
    execute format('alter table public.%I enable row level security', name);
  end loop;
end $$;

create policy "read own profile" on public.profiles for select to authenticated
  using (user_id = auth.uid() or public.is_super_admin());
create policy "super admins manage profiles" on public.profiles for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

create policy "public reads categories" on public.categories for select to anon, authenticated using (true);
create policy "admins manage categories" on public.categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "public reads tags" on public.tags for select to anon, authenticated using (true);
create policy "admins manage tags" on public.tags for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "public reads published content" on public.content_items for select to anon, authenticated
  using (status = 'published');
create policy "admins manage content" on public.content_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "staff read content" on public.content_items for select to authenticated using (public.is_staff());
-- Editors write drafts and submit them. Only an admin can make something public.
create policy "editors add drafts" on public.content_items for insert to authenticated
  with check (public.is_staff() and status in ('draft', 'pending'));
create policy "editors change drafts" on public.content_items for update to authenticated
  using (public.is_staff() and status in ('draft', 'pending'))
  with check (public.is_staff() and status in ('draft', 'pending'));

create policy "public reads links of published content" on public.content_categories for select to anon, authenticated
  using (exists (select 1 from public.content_items where id = content_id and status = 'published'));
create policy "admins manage category links" on public.content_categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "public reads tags of published content" on public.content_tags for select to anon, authenticated
  using (exists (select 1 from public.content_items where id = content_id and status = 'published'));
create policy "admins manage tag links" on public.content_tags for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "public reads public settings" on public.site_settings for select to anon, authenticated using (is_public);
create policy "super admins manage settings" on public.site_settings for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- Visitors may add a message but cannot pre-set its workflow fields or read any back.
create policy "public sends submissions" on public.submissions for insert to anon, authenticated
  with check (status = 'new' and not email_sent and not sms_sent and updated_by is null);
create policy "admins manage submissions" on public.submissions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "admins manage subscribers" on public.subscribers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "admins read communication logs" on public.communication_logs for select to authenticated
  using (public.is_admin());
create policy "staff read media" on public.media for select to authenticated using (public.is_staff());
create policy "admins manage media" on public.media for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "staff read activity" on public.activity_logs for select to authenticated using (public.is_staff());

-- ---------------------------------------------------------------- grants (row level security still applies)

grant usage on schema public to anon, authenticated, service_role;
grant select on public.site_settings, public.content_items, public.categories, public.tags,
  public.content_categories, public.content_tags to anon, authenticated;
grant insert on public.submissions to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;

-- ---------------------------------------------------------------- media storage bucket
-- Public to read. Only the API (service role) writes to it.
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public) values ('media', 'media', true)
    on conflict (id) do nothing;
  end if;
end $$;

-- The browser uses Supabase only to sign in. Every read and write of a table goes through the API,
-- which uses the service role, so the public roles keep nothing but the right to read public pages.

drop policy "public sends submissions" on public.submissions;

-- Supabase gives anon and authenticated every privilege on new tables. That includes TRUNCATE, which
-- row level security does not stop. This takes away column privileges as well.
revoke all on all tables in schema public from anon, authenticated;

-- Columns that hold staff ids are left out, so these tables must be read by column name, not with *.
-- A column added later stays private until it is granted.
grant select (id, slug, type, status, title, summary, body, sections, image_url, image_alt, media_url, location,
  event_date, is_featured, is_sample, sort_order, seo_title, seo_description, scheduled_for, published_at,
  created_at, updated_at) on public.content_items to anon, authenticated;
grant select (id, name, slug, description, created_at, updated_at) on public.categories to anon, authenticated;
grant select (id, name, slug, created_at, updated_at) on public.tags to anon, authenticated;
grant select (id, key, value, is_public, created_at, updated_at) on public.site_settings to anon, authenticated;
grant select on public.content_categories, public.content_tags to anon, authenticated;

-- Admins may change settings, as in the API.
drop policy "super admins manage settings" on public.site_settings;
create policy "admins manage settings" on public.site_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- The mandate: pillars, engines, economic layers, sector priorities, training modules, rituals,
-- chapters and canon entries join the other kinds in content_items. What only one kind has is kept
-- in `details` (shapes in backend/src/shared/kinds.ts). Programmes and publications name their pillar.
-- Join messages keep the pathway's answers in submissions.details. Nothing is removed or rewritten.

alter table public.content_items drop constraint content_items_type_check;
alter table public.content_items add constraint content_items_type_check check (type in (
  'initiative', 'story', 'gallery', 'page',
  'pillar', 'engine', 'economic_layer', 'decade', 'module', 'ritual', 'chapter', 'canon'
));

alter table public.content_items
  add column details  jsonb not null default '{}'::jsonb,
  add column pillar_id uuid references public.content_items (id) on delete set null,
  add constraint content_items_details_is_object check (jsonb_typeof(details) = 'object'),
  add constraint content_items_pillar_not_self check (pillar_id is null or pillar_id <> id);

create index content_items_pillar_idx on public.content_items (pillar_id) where pillar_id is not null;

-- pillar_id may only point at a pillar. The API checks this too; the trigger keeps a hand edit honest.
create function public.check_pillar_link() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.pillar_id is not null
     and not exists (select 1 from public.content_items where id = new.pillar_id and type = 'pillar') then
    raise exception 'pillar_id must point at a pillar' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger content_items_pillar_link
  before insert or update of pillar_id on public.content_items
  for each row execute function public.check_pillar_link();

alter table public.submissions
  add column details jsonb not null default '{}'::jsonb,
  add constraint submissions_details_is_object check (jsonb_typeof(details) = 'object');

-- The public site reads the new columns. submissions stays private.
grant select (details, pillar_id) on public.content_items to anon, authenticated;
