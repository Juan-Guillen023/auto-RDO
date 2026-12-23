-- =============================================================================
-- 010 — Backlog de serviços: uma linha por item (SO/linha) da planilha.
-- Executar uma única vez no SQL Editor do Supabase, depois da 009 e ANTES de
-- publicar o frontend (a aba Backlog consulta esta tabela).
--
-- Só ACRESCENTA: uma tabela e uma policy. Nada do que já existe é alterado.
--
-- Os dados do backlog NÃO ficam no repositório, que é público: a carga inicial
-- é um arquivo SQL à parte.
-- =============================================================================

-- Horas totais, FY, Q, P e W não são colunas: a tela calcula a partir das
-- diárias e da data de execução, como as fórmulas da planilha faziam.
create table public.backlog (
  id             bigint  generated always as identity primary key,  -- também é a ordem da lista
  indice         text,     -- "SO/linha", ex.: 1234567/1.1
  so             text    not null,
  cliente        text    not null,
  cidade         text,
  vendedor       text,
  valor_usd      numeric,
  descricao      text,
  area           text,     -- instrumentação, analítica, medição...
  po_recebido_em date,
  proposta       text,
  po_contrato    text,
  categoria      text,     -- EB (embarcado) conta 12 h por diária; as demais, 8 h
  tecnico        text,
  diarias        numeric,
  qtd_tecnicos   numeric,
  mob            numeric,
  data_execucao  date,
  status         text,
  observacao     text,
  docs           text,
  docs_url       text
);

alter table public.backlog enable row level security;

-- Por enquanto só administradores veem e alteram. Para liberar a leitura a
-- outros perfis no futuro, basta criar mais uma policy `for select`.
create policy "backlog: admin acessa"
  on public.backlog for all to authenticated
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));

revoke all on public.backlog from anon;
grant select, insert, update, delete on public.backlog to authenticated;
