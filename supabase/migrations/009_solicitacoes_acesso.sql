-- =============================================================================
-- 009 — Solicitações de acesso: conta nova nasce PENDENTE e só usa o app
-- depois que um administrador aprova (como técnico ou como visualizador).
-- Executar uma única vez no SQL Editor do Supabase, depois da 008 e ANTES de
-- publicar o frontend (que chama meu_perfil() logo após o login).
--
-- Só ACRESCENTA: uma tabela, um gatilho, funções e policies novas. Nada do que
-- já existe é alterado ou apagado.
--
-- Contas que já existem NÃO ganham solicitação e continuam funcionando como
-- hoje: "sem solicitação" = liberado. Só quem se cadastrar depois desta
-- migração passa pela aprovação. Contas criadas pelo painel do Supabase
-- (Authentication → Add user) também nascem pendentes: aprove pela tela.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tabela: uma solicitação por conta. Sem policy: ninguém lê nem altera pela
-- API diretamente — só pelas funções abaixo, que conferem se é admin.
-- -----------------------------------------------------------------------------
create table public.solicitacoes_acesso (
  user_id       uuid        primary key references auth.users (id) on delete cascade,
  email         text        not null default '',
  status        text        not null default 'pendente'
                            check (status in ('pendente', 'aprovada', 'recusada')),
  perfil        text        check (perfil in ('tecnico', 'visualizador')),
  solicitado_em timestamptz not null default now(),
  decidido_em   timestamptz,
  decidido_por  uuid        references auth.users (id) on delete set null,
  -- Aprovada sempre diz o perfil; pendente/recusada nunca têm perfil
  constraint solicitacoes_perfil_coerente check ((status = 'aprovada') = (perfil is not null))
);

create index solicitacoes_acesso_status_idx
  on public.solicitacoes_acesso (status, solicitado_em desc);

alter table public.solicitacoes_acesso enable row level security;

-- -----------------------------------------------------------------------------
-- Gatilho: toda conta criada daqui em diante ganha uma solicitação pendente.
-- Se o INSERT falhar, o cadastro falha junto — de propósito: uma conta sem
-- solicitação seria tratada como liberada.
-- -----------------------------------------------------------------------------
create function public.criar_solicitacao_acesso()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.solicitacoes_acesso (user_id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke execute on function public.criar_solicitacao_acesso() from public, anon, authenticated;

create trigger auth_users_criar_solicitacao_acesso
  after insert on auth.users
  for each row execute function public.criar_solicitacao_acesso();

-- -----------------------------------------------------------------------------
-- Quem está logado ainda não pode usar o app? (pendente ou recusado)
-- Admin nunca fica bloqueado: promover alguém a admin já é aprová-lo.
-- -----------------------------------------------------------------------------
create function public.eh_pendente()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.solicitacoes_acesso s
    where s.user_id = (select auth.uid())
      and s.status <> 'aprovada'
  )
  and not exists (
    select 1 from public.administradores a where a.user_id = (select auth.uid())
  );
$$;

revoke execute on function public.eh_pendente() from public, anon;
grant execute on function public.eh_pendente() to authenticated;

-- -----------------------------------------------------------------------------
-- Bloqueio. Como na 007, policies `restrictive` são combinadas com AND às
-- demais: travam o pendente sem reescrever nenhuma policy existente, e
-- continuam valendo para qualquer permissão criada no futuro.
-- -----------------------------------------------------------------------------
create policy "relatorios: pendente não lê"
  on public.relatorios as restrictive for select to authenticated
  using (not (select public.eh_pendente()));

create policy "relatorios: pendente não cria"
  on public.relatorios as restrictive for insert to authenticated
  with check (not (select public.eh_pendente()));

create policy "relatorios: pendente não altera"
  on public.relatorios as restrictive for update to authenticated
  using (not (select public.eh_pendente()));

create policy "relatorios: pendente não exclui"
  on public.relatorios as restrictive for delete to authenticated
  using (not (select public.eh_pendente()));

create policy "rdos_assinados: pendente não lê"
  on public.rdos_assinados as restrictive for select to authenticated
  using (not (select public.eh_pendente()));

create policy "rdos_assinados: pendente não envia"
  on public.rdos_assinados as restrictive for insert to authenticated
  with check (not (select public.eh_pendente()));

create policy "rdos_assinados: pendente não remove"
  on public.rdos_assinados as restrictive for delete to authenticated
  using (not (select public.eh_pendente()));

-- Sem filtro de bucket: vale para fotos, PDFs e RDOs assinados
create policy "storage: pendente não lê"
  on storage.objects as restrictive for select to authenticated
  using (not (select public.eh_pendente()));

create policy "storage: pendente não envia"
  on storage.objects as restrictive for insert to authenticated
  with check (not (select public.eh_pendente()));

create policy "storage: pendente não atualiza"
  on storage.objects as restrictive for update to authenticated
  using (not (select public.eh_pendente()));

create policy "storage: pendente não exclui"
  on storage.objects as restrictive for delete to authenticated
  using (not (select public.eh_pendente()));

-- -----------------------------------------------------------------------------
-- Perfil do usuário logado, numa única chamada, para o frontend escolher a
-- tela. Só serve para a interface: quem bloqueia de fato são as policies.
--   acesso: 'liberado' | 'pendente' | 'recusado'
-- -----------------------------------------------------------------------------
create function public.meu_perfil()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'acesso', case
      when not (select public.eh_pendente()) then 'liberado'
      when exists (
        select 1 from public.solicitacoes_acesso s
        where s.user_id = (select auth.uid()) and s.status = 'recusada'
      ) then 'recusado'
      else 'pendente'
    end,
    'admin', exists (
      select 1 from public.administradores a where a.user_id = (select auth.uid())
    ),
    'visualizador', exists (
      select 1 from public.visualizadores v where v.user_id = (select auth.uid())
    )
  );
$$;

revoke execute on function public.meu_perfil() from public, anon;
grant execute on function public.meu_perfil() to authenticated;

-- -----------------------------------------------------------------------------
-- Tela do admin: listar e decidir. `security definer` para ler/escrever as
-- tabelas sem policy; por isso a PRIMEIRA coisa que cada uma faz é conferir
-- se quem chama é admin.
-- -----------------------------------------------------------------------------
create function public.listar_solicitacoes_acesso()
returns table (
  user_id       uuid,
  email         text,
  status        text,
  perfil        text,
  solicitado_em timestamptz,
  decidido_em   timestamptz,
  decidido_por_email text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select public.eh_admin()) then
    raise exception 'Apenas administradores podem ver as solicitações de acesso.'
      using errcode = '42501';
  end if;

  return query
    select s.user_id, s.email, s.status, s.perfil, s.solicitado_em, s.decidido_em,
           coalesce(d.email, '')::text
    from public.solicitacoes_acesso s
    left join auth.users d on d.id = s.decidido_por
    order by (s.status = 'pendente') desc, s.solicitado_em desc;
end;
$$;

revoke execute on function public.listar_solicitacoes_acesso() from public, anon;
grant execute on function public.listar_solicitacoes_acesso() to authenticated;

-- decisao: 'tecnico' | 'visualizador' | 'recusar'. Pode ser chamada de novo
-- para mudar uma decisão (ex.: aprovar quem foi recusado por engano).
create function public.decidir_solicitacao_acesso(solicitante uuid, decisao text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.eh_admin()) then
    raise exception 'Apenas administradores podem aprovar contas.'
      using errcode = '42501';
  end if;

  if decisao not in ('tecnico', 'visualizador', 'recusar') then
    raise exception 'Decisão inválida: %', decisao using errcode = '22023';
  end if;

  update public.solicitacoes_acesso
  set status       = case when decisao = 'recusar' then 'recusada' else 'aprovada' end,
      perfil       = case when decisao = 'recusar' then null else decisao end,
      decidido_em  = now(),
      decidido_por = (select auth.uid())
  where user_id = solicitante;

  if not found then
    raise exception 'Solicitação não encontrada.' using errcode = 'P0002';
  end if;

  -- O perfil "visualizador" é a tabela da 007; técnico = não estar nela
  if decisao = 'visualizador' then
    insert into public.visualizadores (user_id) values (solicitante)
    on conflict (user_id) do nothing;
  else
    delete from public.visualizadores where user_id = solicitante;
  end if;
end;
$$;

revoke execute on function public.decidir_solicitacao_acesso(uuid, text) from public, anon;
grant execute on function public.decidir_solicitacao_acesso(uuid, text) to authenticated;
