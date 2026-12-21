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
