-- =============================================================================
-- 008 — RDO assinado: o PDF assinado pelo cliente, ou o e-mail (.eml/.msg) com
-- o "de acordo" dele, anexado a um relatório FINALIZADO.
-- Executar uma única vez no SQL Editor do Supabase, depois da 007 e ANTES de
-- publicar o frontend (a lista de relatórios consulta a tabela nova).
--
-- Só ACRESCENTA: um bucket, uma tabela, funções e policies novas. Nada do que
-- já existe é alterado ou apagado.
--
-- Quem pode o quê:
--   • técnico dono do relatório ou admin → envia, baixa e remove anexos
--     (enviar/remover só com o relatório finalizado);
--   • visualizador → só baixa (as policies restritivas da 007 já bloqueiam
--     qualquer envio dele ao Storage; abaixo há as equivalentes da tabela).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Bucket PRIVADO. Caminho: <relatorio_id>/<uuid>.<pdf|eml|msg> — vários
-- arquivos por relatório (ex.: o PDF assinado e o e-mail de aceite).
-- O frontend envia o content-type pela extensão, porque o navegador costuma
-- mandar .msg/.eml como application/octet-stream. Limite: 25 MB por arquivo.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'rdos-assinados', 'rdos-assinados', false, 26214400,
  array['application/pdf', 'message/rfc822', 'application/vnd.ms-outlook']
);

-- -----------------------------------------------------------------------------
-- Tabela: um registro por arquivo enviado. É ela que a lista consulta para
-- mostrar os anexos de cada relatório, sem precisar listar o Storage.
-- -----------------------------------------------------------------------------
create table public.rdos_assinados (
  id                uuid        primary key default gen_random_uuid(),
  relatorio_id      uuid        not null references public.relatorios (id) on delete cascade,
  caminho           text        not null unique,   -- caminho no bucket rdos-assinados
  nome_original     text        not null,          -- nome do arquivo como foi enviado
  tipo              text        not null check (tipo in ('pdf', 'email')),
  tamanho           bigint      not null default 0,
  enviado_por       uuid        references auth.users (id) on delete set null,
  enviado_por_email text        not null default '',
  enviado_em        timestamptz not null default now()
);

create index rdos_assinados_relatorio_idx on public.rdos_assinados (relatorio_id);

-- Quem enviou e quando: SEMPRE o banco decide, nunca o cliente (mesma ideia do
-- autor_email da 005). O e-mail vem do token de quem está logado.
create function public.preencher_envio_assinado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.enviado_por       := (select auth.uid());
  new.enviado_por_email := coalesce((select auth.jwt() ->> 'email'), '');
  new.enviado_em        := now();
  return new;
end;
$$;

revoke execute on function public.preencher_envio_assinado() from public, anon, authenticated;

create trigger rdos_assinados_preencher_envio
  before insert on public.rdos_assinados
  for each row execute function public.preencher_envio_assinado();

-- -----------------------------------------------------------------------------
-- Regras de acesso. Como na 006, as funções NÃO são security definer: o
-- SELECT em `relatorios` passa pelo RLS da própria tabela, então "quem
-- enxerga o relatório" (dono, admin ou visualizador) é decidido lá.
-- -----------------------------------------------------------------------------

-- Ler/baixar: quem enxerga o relatório. Recebe o id como texto para servir
-- tanto à tabela quanto ao caminho do Storage (1ª pasta = id do relatório).
create function public.pode_ler_assinado(relatorio text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.relatorios r where r.id::text = relatorio
  );
$$;

-- Enviar/remover: relatório finalizado, e quem está logado é o dono ou admin
create function public.pode_enviar_assinado(relatorio text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.relatorios r
    where r.id::text = relatorio
      and r.status = 'finalizado'
      and (r.user_id = (select auth.uid()) or (select public.eh_admin()))
  );
$$;

revoke execute on function public.pode_ler_assinado(text) from public, anon;
revoke execute on function public.pode_enviar_assinado(text) from public, anon;
grant execute on function public.pode_ler_assinado(text) to authenticated;
grant execute on function public.pode_enviar_assinado(text) to authenticated;

-- Tabela -----------------------------------------------------------------------
alter table public.rdos_assinados enable row level security;

create policy "rdos_assinados: lê"
  on public.rdos_assinados for select to authenticated
  using (public.pode_ler_assinado(relatorio_id::text));

create policy "rdos_assinados: envia"
  on public.rdos_assinados for insert to authenticated
  with check (
    public.pode_enviar_assinado(relatorio_id::text)
    -- O registro só pode apontar para a pasta do próprio relatório
    and split_part(caminho, '/', 1) = relatorio_id::text
  );

create policy "rdos_assinados: remove"
  on public.rdos_assinados for delete to authenticated
  using (public.pode_enviar_assinado(relatorio_id::text));

-- Sem policy de UPDATE: um anexo nunca é alterado, só removido e reenviado.

-- Visualizador: mesmas travas `restrictive` da 007, agora para a tabela nova
create policy "rdos_assinados: visualizador não envia"
  on public.rdos_assinados as restrictive for insert to authenticated
  with check (not (select public.eh_visualizador()));

create policy "rdos_assinados: visualizador não remove"
  on public.rdos_assinados as restrictive for delete to authenticated
  using (not (select public.eh_visualizador()));

-- Storage ----------------------------------------------------------------------
-- Envio sem upsert (cada arquivo tem nome único), então não há policy de UPDATE.
-- O bloqueio do visualizador no Storage já vem da 007 (vale para todo bucket).
create policy "rdos-assinados: lê"
  on storage.objects for select to authenticated
  using (bucket_id = 'rdos-assinados' and public.pode_ler_assinado(split_part(name, '/', 1)));

create policy "rdos-assinados: envia"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'rdos-assinados' and public.pode_enviar_assinado(split_part(name, '/', 1)));

create policy "rdos-assinados: remove"
  on storage.objects for delete to authenticated
  using (bucket_id = 'rdos-assinados' and public.pode_enviar_assinado(split_part(name, '/', 1)));
