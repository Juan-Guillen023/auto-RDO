-- =============================================================================
-- 007 — Visualizadores: usuários que só CONSULTAM relatórios finalizados (de
-- todos os técnicos) e baixam o PDF. Não criam, editam nem excluem nada.
-- Executar uma única vez no SQL Editor do Supabase, depois da 006 e ANTES de
-- publicar o frontend (que chama eh_visualizador() logo após o login).
-- =============================================================================

create table public.visualizadores (
  user_id   uuid        primary key references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now()
);

-- Como em `administradores` (002): sem policy, ninguém altera perfis pela API
alter table public.visualizadores enable row level security;

create function public.eh_visualizador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.visualizadores where user_id = (select auth.uid())
  );
$$;

revoke execute on function public.eh_visualizador() from public, anon;
grant execute on function public.eh_visualizador() to authenticated;

-- Leitura. O PDF vem junto: a policy "pdfs: lê" (006) libera o arquivo de todo
-- relatório que a pessoa enxerga. Reabrir o relatório retira os dois.
create policy "relatorios: visualizador lê finalizados"
  on public.relatorios for select to authenticated
  using (status = 'finalizado' and (select public.eh_visualizador()));

-- Escrita. A 006 também deixa GRAVAR e APAGAR o PDF de quem enxerga o relatório,
-- e a 001 deixa qualquer usuário criar os próprios. Policies `restrictive` são
-- combinadas com AND às demais: bloqueiam o visualizador sem reescrever as
-- existentes, e continuam valendo para qualquer permissão criada no futuro.
create policy "relatorios: visualizador não cria"
  on public.relatorios as restrictive for insert to authenticated
  with check (not (select public.eh_visualizador()));

create policy "relatorios: visualizador não altera"
  on public.relatorios as restrictive for update to authenticated
  using (not (select public.eh_visualizador()));

create policy "relatorios: visualizador não exclui"
  on public.relatorios as restrictive for delete to authenticated
  using (not (select public.eh_visualizador()));

-- Sem filtro de bucket: vale para fotos e PDFs
create policy "storage: visualizador não envia"
  on storage.objects as restrictive for insert to authenticated
  with check (not (select public.eh_visualizador()));

create policy "storage: visualizador não atualiza"
  on storage.objects as restrictive for update to authenticated
  using (not (select public.eh_visualizador()));

create policy "storage: visualizador não exclui"
  on storage.objects as restrictive for delete to authenticated
  using (not (select public.eh_visualizador()));
