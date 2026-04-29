-- Specter — Tabelas auxiliares de telemetria
-- Cria peca_documents (arquivo das peças geradas) e notifications (sino realtime).
-- Ambas com RLS por user_id e índices para listagens cronológicas.

-- =========================
-- peca_documents
-- =========================
create table if not exists public.peca_documents (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  event_id    uuid references public.activity_events(id) on delete set null,
  module      text not null,
  peca_type   text,
  title       text not null,
  content     text not null,
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists peca_documents_user_created_idx
  on public.peca_documents (user_id, created_at desc);

alter table public.peca_documents enable row level security;

drop policy if exists "peca_documents_select_own" on public.peca_documents;
create policy "peca_documents_select_own"
  on public.peca_documents
  for select
  using (auth.uid() = user_id);

drop policy if exists "peca_documents_insert_own" on public.peca_documents;
create policy "peca_documents_insert_own"
  on public.peca_documents
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "peca_documents_delete_own" on public.peca_documents;
create policy "peca_documents_delete_own"
  on public.peca_documents
  for delete
  using (auth.uid() = user_id);

-- =========================
-- notifications
-- =========================
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  module      text,
  title       text not null,
  detail      text,
  link        text,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

create index if not exists notifications_user_unread_idx
  on public.notifications (user_id) where read_at is null;

alter table public.notifications enable row level security;

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications
  for select
  using (auth.uid() = user_id);

drop policy if exists "notifications_insert_own" on public.notifications;
create policy "notifications_insert_own"
  on public.notifications
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
  on public.notifications
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
