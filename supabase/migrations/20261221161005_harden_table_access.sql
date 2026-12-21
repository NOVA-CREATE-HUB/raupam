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
