-- =============================================================================
-- 011 — Colunas excluídas da aba Backlog.
-- Executar uma única vez no SQL Editor do Supabase, depois da 010.
--
-- Só ACRESCENTA uma tabela. Excluir uma coluna na tela NÃO apaga os dados dela
-- em `backlog`: só guarda aqui que ela não deve aparecer, para todos os
-- administradores. Trazer a coluna de volta remove a linha daqui.
-- =============================================================================

create table public.backlog_colunas_ocultas (
  chave text primary key   -- nome da coluna em frontend/src/constants/backlog.js
);

alter table public.backlog_colunas_ocultas enable row level security;

create policy "backlog_colunas_ocultas: admin acessa"
  on public.backlog_colunas_ocultas for all to authenticated
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));

revoke all on public.backlog_colunas_ocultas from anon;
grant select, insert, update, delete on public.backlog_colunas_ocultas to authenticated;
