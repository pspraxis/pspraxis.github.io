-- ============================================================
-- PRIVATE PAPER PAGES (Optimus-02 and later papers under review)
-- Run once, after schema.sql. Safe to run again.
--
-- The page and its figures live in this table, never in the website or its
-- public repository. Visitors cannot read the table: they get one file at a
-- time from get_restricted_file(), which first checks their access token
-- against an approved request for the same paper. Rejecting a request on
-- /admin shuts its link at once.
-- ============================================================
create table if not exists public.restricted_files (
  slug text not null check (char_length(slug) between 1 and 120),
  path text not null check (char_length(path) between 1 and 200),
  body text not null,
  updated_at timestamptz not null default now(),
  primary key (slug, path)
);

alter table public.restricted_files enable row level security;

drop policy if exists "Only admin can manage private paper files" on public.restricted_files;
create policy "Only admin can manage private paper files"
  on public.restricted_files for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- True for the admin, or for a token that belongs to an approved request.
create or replace function public.can_read_restricted(p_slug text, p_token text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or public.check_research_access(p_slug, p_token);
$$;

create or replace function public.list_restricted_files(p_slug text, p_token text)
returns table (path text)
language sql
stable
security definer
set search_path = public
as $$
  select f.path from public.restricted_files f
  where f.slug = p_slug and public.can_read_restricted(p_slug, p_token)
  order by f.path;
$$;

create or replace function public.get_restricted_file(p_slug text, p_token text, p_path text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select f.body from public.restricted_files f
  where f.slug = p_slug and f.path = p_path and public.can_read_restricted(p_slug, p_token);
$$;

revoke all on public.restricted_files from anon;
grant select, insert, update, delete on public.restricted_files to authenticated;
grant execute on function public.can_read_restricted(text, text) to anon, authenticated;
grant execute on function public.list_restricted_files(text, text) to anon, authenticated;
grant execute on function public.get_restricted_file(text, text, text) to anon, authenticated;

-- ============================================================
-- DATA API GRANTS
-- Supabase projects made after 30 May 2026 expose no table to the website
-- until it is granted here. The row level security policies above still
-- decide which rows each visitor can see or change.
-- ============================================================
grant select on public.comments, public.ratings, public.contributions, public.game_scores to anon;
grant select, insert, delete on public.comments to authenticated;
grant select, insert, update on public.ratings to authenticated;
grant select, insert, update, delete on public.contributions to authenticated;
grant select, insert, delete on public.game_scores to authenticated;
grant insert on public.game_scores, public.paper_reads, public.research_access_requests to anon;
grant select, insert on public.paper_reads to authenticated;
grant select, insert, update, delete on public.research_access_requests to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- Proposals hold the sender's email address, so only the sender and the admin can read them.
drop policy if exists "Accepted contributions are public; pending visible to author or admin" on public.contributions;
drop policy if exists "Contributions are visible to their author and the admin" on public.contributions;
create policy "Contributions are visible to their author and the admin"
  on public.contributions for select
  using (auth.uid() = user_id or public.is_admin());
