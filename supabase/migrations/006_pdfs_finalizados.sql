-- =============================================================================
-- 006 — PDF arquivado dos relatórios finalizados.
-- Executar uma única vez no SQL Editor do Supabase, depois da 005.
-- =============================================================================

-- Bucket PRIVADO, só para PDF. Caminho: <relatorio_id>.pdf — um arquivo por
-- relatório; finalizar de novo sobrescreve o anterior.
insert into storage.buckets (id, name, public, allowed_mime_types)
values ('pdfs', 'pdfs', false, array['application/pdf']);

-- Regra única: quem enxerga o relatório pode ler, gravar e apagar o PDF dele.
-- O SELECT em `relatorios` abaixo passa pelo RLS da própria tabela (001/002),
-- então "dono ou admin" é decidido lá — nenhuma regra de acesso duplicada aqui.
create function public.pode_acessar_pdf(caminho text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.relatorios r where r.id::text || '.pdf' = caminho
  );
$$;

revoke execute on function public.pode_acessar_pdf(text) from public, anon;
grant execute on function public.pode_acessar_pdf(text) to authenticated;

create policy "pdfs: lê"
  on storage.objects for select to authenticated
  using (bucket_id = 'pdfs' and public.pode_acessar_pdf(name));

create policy "pdfs: envia"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'pdfs' and public.pode_acessar_pdf(name));

-- O upload usa upsert (sobrescreve ao finalizar de novo), que exige UPDATE
create policy "pdfs: atualiza"
  on storage.objects for update to authenticated
  using (bucket_id = 'pdfs' and public.pode_acessar_pdf(name))
  with check (bucket_id = 'pdfs' and public.pode_acessar_pdf(name));

create policy "pdfs: exclui"
  on storage.objects for delete to authenticated
  using (bucket_id = 'pdfs' and public.pode_acessar_pdf(name));
