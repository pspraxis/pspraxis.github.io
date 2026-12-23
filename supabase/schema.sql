-- ============================================================================
-- Piyush Singh Portfolio — Supabase Database Schema
-- Features: Profiles, Public Comments, 1-5 Star Ratings, Future "Join the Mission" Contributions
-- ============================================================================

-- 1. Enable UUID extension
create extension if not exists "uuid-ossp";

-- 2. Comments table (for projects, articles, poems)
create table if not exists public.comments (
  id uuid primary key default uuid_generate_v4(),
  content_type text not null check (content_type in ('project', 'article', 'poem')),
  slug text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  author_avatar text,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists idx_comments_target on public.comments (content_type, slug, created_at desc);

-- 3. Ratings table (1-5 stars per user per item)
create table if not exists public.ratings (
  id uuid primary key default uuid_generate_v4(),
  content_type text not null check (content_type in ('project', 'article', 'poem')),
  slug text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  stars integer not null check (stars between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (content_type, slug, user_id)
);

create index if not exists idx_ratings_target on public.ratings (content_type, slug);

-- 4. Future "Join the Mission" Contributions table
create table if not exists public.contributions (
  id uuid primary key default uuid_generate_v4(),
  project_slug text not null,
  user_id uuid references auth.users(id) on delete set null,
  contributor_name text not null,
  contributor_email text not null,
  title text not null check (char_length(title) between 3 and 160),
  proposal text not null check (char_length(proposal) between 10 and 4000),
  area text not null default 'research' check (area in ('hardware', 'firmware', 'software', 'research', 'design')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'archived')),
  created_at timestamptz not null default now()
);

create index if not exists idx_contributions_project on public.contributions (project_slug, status);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================

alter table public.comments enable row level security;
alter table public.ratings enable row level security;
alter table public.contributions enable row level security;

-- The verified Gmail / Google address of the visitor, or null. Only a session that
-- was opened with "Continue with Google" counts: anyone can type somebody else's
-- address into an email + password account, so those never get past this.
create or replace function public.google_email()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select lower(i.identity_data ->> 'email')
  from auth.identities i
  where i.user_id = auth.uid()
    and i.provider = 'google'
    and i.identity_data ->> 'email_verified' = 'true'
    and coalesce(auth.jwt() -> 'amr', '[]'::jsonb) @> '[{"method": "oauth"}]'::jsonb
  order by i.last_sign_in_at desc nulls last
  limit 1;
$$;

-- Helper: the site owner's email. Whoever signs in to Google with it is the admin.
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce(public.google_email(), '') = 'singhpiyush8414@gmail.com';
$$;

grant execute on function public.google_email() to anon, authenticated;

-- COMMENTS POLICIES
create policy "Comments are publicly readable"
  on public.comments for select
  using (true);

create policy "Authenticated users can insert comments"
  on public.comments for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Authors or admin can delete comments"
  on public.comments for delete
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

-- RATINGS POLICIES
create policy "Ratings are publicly readable"
  on public.ratings for select
  using (true);

create policy "Authenticated users can insert ratings"
  on public.ratings for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own ratings"
  on public.ratings for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- CONTRIBUTIONS POLICIES
create policy "Contributions are visible to their author and the admin"
  on public.contributions for select
  using (auth.uid() = user_id or public.is_admin());

create policy "Authenticated users can submit contributions"
  on public.contributions for insert
  to authenticated
  with check (auth.uid() = user_id and status = 'pending');

create policy "Only admin can update contribution status"
  on public.contributions for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Only admin can delete contributions"
  on public.contributions for delete
  to authenticated
  using (public.is_admin());


-- ============================================================
-- PACKET RUN LEADERBOARD (/play)
-- Anyone can read the board and add a score; nobody can edit or
-- delete through the API. Limits keep junk out.
-- ============================================================
create table if not exists public.game_scores (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 16),
  score integer not null check (score between 0 and 2000000),
  stage integer not null default 1 check (stage between 1 and 200),
  created_at timestamptz not null default now()
);

create index if not exists game_scores_score_idx on public.game_scores (score desc);

alter table public.game_scores enable row level security;

create policy "Game scores are publicly readable"
  on public.game_scores for select
  using (true);

create policy "Anyone can add a game score"
  on public.game_scores for insert
  to anon, authenticated
  with check (char_length(name) between 1 and 16 and score between 0 and 2000000);

create policy "Only admin can delete game scores"
  on public.game_scores for delete
  to authenticated
  using (public.is_admin());

-- ============================================================
-- PAPER READERS (CANVAS Lab "Easy access to the paper")
-- Anyone can log their name + designation when they open a paper;
-- only the admin can read the list (shown on /admin).
-- ============================================================
create table if not exists public.paper_reads (
  id bigint generated always as identity primary key,
  slug text not null check (char_length(slug) between 1 and 120),
  reader_name text not null check (char_length(reader_name) between 1 and 80),
  designation text not null check (designation in ('Student', 'PhD scholar', 'Professor / Faculty', 'Researcher', 'Industry engineer', 'Recruiter / HR', 'Other')),
  created_at timestamptz not null default now()
);

create index if not exists paper_reads_slug_idx on public.paper_reads (slug, created_at desc);

alter table public.paper_reads enable row level security;

create policy "Anyone can log a paper read"
  on public.paper_reads for insert
  to anon, authenticated
  with check (char_length(reader_name) between 1 and 80);

create policy "Only admin can see paper readers"
  on public.paper_reads for select
  to authenticated
  using (public.is_admin());

-- ============================================================
-- RESTRICTED RESEARCH PAGES (CANVAS Lab papers under review)
-- Visitors ask for access; only the admin can read, approve or
-- reject requests. An approved request gets a random token; the
-- page checks a token with check_research_access(), which never
-- exposes the table itself.
-- ============================================================
create table if not exists public.research_access_requests (
  id uuid primary key default uuid_generate_v4(),
  slug text not null check (char_length(slug) between 1 and 120),
  title text check (title is null or char_length(title) <= 300),
  name text not null check (char_length(name) between 2 and 80),
  email text not null check (char_length(email) between 5 and 120 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  designation text not null check (char_length(designation) between 2 and 40),
  organisation text not null check (char_length(organisation) between 2 and 120),
  purpose text check (purpose is null or char_length(purpose) <= 600),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  token text unique,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create index if not exists research_access_slug_idx on public.research_access_requests (slug, created_at desc);

alter table public.research_access_requests enable row level security;

create policy "Anyone can ask for access"
  on public.research_access_requests for insert
  to anon, authenticated
  with check (status = 'pending' and token is null and decided_at is null);

create policy "Only admin can see access requests"
  on public.research_access_requests for select
  to authenticated
  using (public.is_admin());

create policy "Only admin can decide access requests"
  on public.research_access_requests for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Only admin can delete access requests"
  on public.research_access_requests for delete
  to authenticated
  using (public.is_admin());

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
