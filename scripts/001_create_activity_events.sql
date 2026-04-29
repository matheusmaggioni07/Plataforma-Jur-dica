create table if not exists public.activity_events (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  module        text not null,
  kind          text not null,
  title         text not null,
  detail        text,
  meta          jsonb not null default '{}'::jsonb,
  hours_saved   numeric(8,2) not null default 0,
  predicted     boolean,
  created_at    timestamptz not null default now()
);
