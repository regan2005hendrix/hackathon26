-- Run once in the Supabase SQL editor. Candidate reviews are private to their recruiter.
create table if not exists public.recruiter_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  jd text not null default '',
  criteria jsonb not null default '[]'::jsonb,
  post text not null default '',
  reviews jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.recruiter_workspaces enable row level security;

create policy "Users read their own workspace" on public.recruiter_workspaces
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create their own workspace" on public.recruiter_workspaces
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update their own workspace" on public.recruiter_workspaces
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
