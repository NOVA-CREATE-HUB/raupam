-- RAU-PAM platform schema.
-- Run once in the Supabase SQL editor. Safe to run again: every statement is idempotent.

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------- tables

-- People who may use the CMS. A Supabase Auth account alone grants nothing;
-- it also needs a row here.
create table if not exists public.admin_profiles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text not null unique,
  full_name  text not null default '',
  role       text not null default 'editor' check (role in ('admin', 'editor')),
  created_at timestamptz not null default now()
);

-- Everything in this table is public. Never store a secret here.
create table if not exists public.site_settings (
  id         uuid primary key default gen_random_uuid(),
  key        text not null unique,
  value      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.content_items (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  type            text not null check (type in ('initiative', 'story', 'gallery', 'page')),
  title           text not null check (length(title) between 1 and 200),
  summary         text not null default '',
  body            text not null default '',
  category        text not null default '',
  image_url       text not null default '',
  image_alt       text not null default '',
  media_url       text not null default '',
  location        text not null default '',
  event_date      timestamptz,
  is_featured     boolean not null default false,
  is_sample       boolean not null default false,
  is_published    boolean not null default false,
  published_at    timestamptz,
  sort_order      integer not null default 0,
  seo_title       text not null default '',
  seo_description text not null default '',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.submissions (
  id         uuid primary key default gen_random_uuid(),
  full_name  text not null check (length(full_name) between 1 and 120),
  email      text not null check (length(email) between 3 and 254),
  phone      text not null default '' check (length(phone) <= 20),
  category   text not null check (length(category) between 1 and 60),
  message    text not null default '' check (length(message) <= 4000),
  status     text not null default 'new' check (status in ('new', 'reviewed', 'contacted')),
  email_sent boolean not null default false,
  sms_sent   boolean not null default false,
  created_at timestamptz not null default now()
);

-- status 'simulated' = no provider key was configured, so nothing left the server.
create table if not exists public.communication_logs (
  id                uuid primary key default gen_random_uuid(),
  channel           text not null check (channel in ('email', 'sms')),
  recipient         text not null,
  subject_or_type   text not null default '',
  status            text not null check (status in ('sent', 'failed', 'simulated')),
  provider_response jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now()
);

create table if not exists public.media (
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
  created_at timestamptz not null default now()
);

create index if not exists content_items_public_idx on public.content_items (type, is_published, sort_order);
create index if not exists submissions_recent_idx   on public.submissions (created_at desc);
create index if not exists comm_logs_recent_idx     on public.communication_logs (created_at desc);
create index if not exists comm_logs_recipient_idx  on public.communication_logs (recipient, created_at desc);

drop trigger if exists site_settings_touch on public.site_settings;
create trigger site_settings_touch before update on public.site_settings
  for each row execute function public.touch_updated_at();
drop trigger if exists content_items_touch on public.content_items;
create trigger content_items_touch before update on public.content_items
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------- roles

-- SECURITY DEFINER so the policies on admin_profiles do not recurse.
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_profiles where user_id = auth.uid());
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_profiles where user_id = auth.uid() and role = 'admin');
$$;

-- ---------------------------------------------------------------- row level security

alter table public.admin_profiles     enable row level security;
alter table public.site_settings      enable row level security;
alter table public.content_items      enable row level security;
alter table public.submissions        enable row level security;
alter table public.communication_logs enable row level security;
alter table public.media              enable row level security;

drop policy if exists "staff read own profile" on public.admin_profiles;
create policy "staff read own profile" on public.admin_profiles for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "admins manage profiles" on public.admin_profiles;
create policy "admins manage profiles" on public.admin_profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public reads settings" on public.site_settings;
create policy "public reads settings" on public.site_settings for select to anon, authenticated using (true);
drop policy if exists "admins manage settings" on public.site_settings;
create policy "admins manage settings" on public.site_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public reads published content" on public.content_items;
create policy "public reads published content" on public.content_items for select to anon, authenticated
  using (is_published);
drop policy if exists "staff manage content" on public.content_items;
create policy "staff manage content" on public.content_items for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- Visitors may add a submission but cannot pre-set its workflow fields or read any back.
drop policy if exists "public sends submissions" on public.submissions;
create policy "public sends submissions" on public.submissions for insert to anon, authenticated
  with check (status = 'new' and not email_sent and not sms_sent);
drop policy if exists "admins manage submissions" on public.submissions;
create policy "admins manage submissions" on public.submissions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins manage logs" on public.communication_logs;
create policy "admins manage logs" on public.communication_logs for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "staff manage media" on public.media;
create policy "staff manage media" on public.media for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------- grants (RLS still applies)

grant usage on schema public to anon, authenticated, service_role;
grant select on public.site_settings, public.content_items to anon, authenticated;
grant insert on public.submissions to anon, authenticated;
grant select, insert, update, delete on
  public.admin_profiles, public.site_settings, public.content_items,
  public.submissions, public.communication_logs, public.media to authenticated;
grant all on
  public.admin_profiles, public.site_settings, public.content_items,
  public.submissions, public.communication_logs, public.media to service_role;

-- ---------------------------------------------------------------- media storage bucket
-- Public to read; only the API (service role) writes to it.
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public) values ('media', 'media', true)
    on conflict (id) do nothing;
  end if;
end $$;
