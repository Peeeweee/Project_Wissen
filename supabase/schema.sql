-- Project Wissen — Supabase Cloud Sync & Shareable Decks Schema
-- Run this once in your Supabase SQL Editor (https://supabase.com/dashboard)

create table if not exists public.user_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  snapshot jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.user_snapshots enable row level security;

create policy "Users can read their own snapshot"
  on public.user_snapshots
  for select
  using (auth.uid() = user_id);

create policy "Users can upsert their own snapshot"
  on public.user_snapshots
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own snapshot"
  on public.user_snapshots
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Phase 3 ready: Public Shareable Deck & Arena Challenge Links
create table if not exists public.shared_decks (
  slug text primary key,
  creator_name text not null default 'Wissen Scholar',
  title text not null,
  exam_name text not null,
  cards jsonb not null default '[]'::jsonb,
  questions jsonb not null default '[]'::jsonb,
  challenge_score integer,
  challenge_rank text,
  created_at timestamptz not null default now()
);

alter table public.shared_decks enable row level security;

create policy "Anyone can view shared decks"
  on public.shared_decks
  for select
  using (true);

create policy "Anyone can publish a shared deck"
  on public.shared_decks
  for insert
  with check (true);
