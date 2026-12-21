-- Torna usuários visualizadores (só consulta). NÃO é migração: rode no SQL
-- Editor quando precisar, trocando os e-mails. Os usuários precisam já ter
-- criado a conta. Se a pessoa estiver com o app aberto, deve recarregar a página.
--
-- ATENÇÃO: o perfil bloqueia TODA escrita, inclusive de quem também é admin.

insert into public.visualizadores (user_id)
select id
from auth.users
where email in (
  'email.do.visualizador@emerson.com'
)
on conflict (user_id) do nothing
returning user_id;  -- deve devolver uma linha por e-mail encontrado

-- Conferir quem é visualizador:
-- select u.email, v.criado_em
-- from public.visualizadores v join auth.users u on u.id = v.user_id;

-- Remover (volta a ser um técnico comum):
-- delete from public.visualizadores
-- where user_id = (select id from auth.users where email = 'email@emerson.com');
