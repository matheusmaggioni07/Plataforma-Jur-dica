-- Donna · CRM forense — vincula múltiplos números de processo ao cliente.
--
-- Modelagem como text[] (e não tabela 1-N) porque:
--   1) o número de processos por cliente costuma ser baixo (1 a ~10)
--   2) sempre é lido junto com o cliente (sem joins de tabela separada)
--   3) RLS já existe no donna_clients — herda automaticamente
--
-- Os valores são gravados normalizados (apenas dígitos) pelo backend
-- via lib/donna/utils.ts → formatProcessNumber, mas nada impede
-- futura migração para um tipo CITEXT/CIText se houver demanda de
-- buscas case-insensitive em massa.

alter table public.donna_clients
  add column if not exists process_numbers text[] not null default '{}';

-- Índice GIN para consultas tipo "qual cliente tem este processo?"
-- Útil quando o usuário cola o número no buscador global e queremos
-- pular direto pro perfil. Não é obrigatório, mas barato.
create index if not exists donna_clients_process_numbers_gin
  on public.donna_clients using gin (process_numbers);
