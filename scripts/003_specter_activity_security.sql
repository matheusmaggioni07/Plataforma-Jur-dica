-- Specter — RLS, índices e Realtime para activity_events e tabelas vizinhas
-- Garante: leitura cruzada bloqueada, listagens rápidas e sino/feed em tempo real.

-- =========================
-- activity_events: RLS + índice
-- =========================
create index if not exists activity_events_user_created_idx
  on public.activity_events (user_id, created_at desc);

alter table public.activity_events enable row level security;

drop policy if exists "activity_events_select_own" on public.activity_events;
create policy "activity_events_select_own"
  on public.activity_events
  for select
  using (auth.uid() = user_id);

drop policy if exists "activity_events_insert_own" on public.activity_events;
create policy "activity_events_insert_own"
  on public.activity_events
  for insert
  with check (auth.uid() = user_id);

-- =========================
-- Realtime publication
-- =========================
-- A publication "supabase_realtime" é criada automaticamente pelo Supabase.
-- Adicionamos as 3 tabelas; usamos DO blocks para que o script seja idempotente
-- (alter publication ... add table falha se a tabela já estiver na publication).

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'activity_events'
  ) then
    execute 'alter publication supabase_realtime add table public.activity_events';
  end if;
end$$;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    execute 'alter publication supabase_realtime add table public.notifications';
  end if;
end$$;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'peca_documents'
  ) then
    execute 'alter publication supabase_realtime add table public.peca_documents';
  end if;
end$$;

-- REPLICA IDENTITY FULL: payload completo nos eventos realtime (UPDATE/DELETE).
alter table public.activity_events replica identity full;
alter table public.notifications  replica identity full;
alter table public.peca_documents replica identity full;
