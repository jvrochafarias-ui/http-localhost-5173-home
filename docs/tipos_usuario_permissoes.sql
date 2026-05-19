-- Apoio para configurar perfis e permissoes no Supabase/PostgreSQL.
-- A tabela tipos_usuario_permissoes relaciona perfis com permissoes.
-- Os usuarios do Detran entram na tabela usuarios apontando para o tipo ADMIN.

insert into tipos_usuario (nome, descricao, ativo)
values
  ('PM', 'Usuario operacional da Policia Militar', true),
  ('ADMIN', 'Administrador do sistema', true)
on conflict (nome) do update
set descricao = excluded.descricao,
    ativo = excluded.ativo,
    updated_at = now();

insert into permissoes (codigo, descricao)
values
  ('app.home', 'Acesso a tela principal'),
  ('app.configuracoes', 'Acesso a tela de configuracoes')
on conflict (codigo) do update
set descricao = excluded.descricao,
    updated_at = now();

insert into tipos_usuario_permissoes (id_tipo_usuario, id_permissao)
select tipo.id, permissao.id
from tipos_usuario tipo
join permissoes permissao
  on (
    (tipo.nome = 'PM' and permissao.codigo = 'app.home')
    or
    (tipo.nome = 'ADMIN' and permissao.codigo in ('app.home', 'app.configuracoes'))
  )
on conflict do nothing;

-- Exemplo de consulta para conferir a matriz de acesso:
select
  tipo.nome as tipo_usuario,
  permissao.codigo as permissao
from tipos_usuario_permissoes relacionamento
join tipos_usuario tipo on tipo.id = relacionamento.id_tipo_usuario
join permissoes permissao on permissao.id = relacionamento.id_permissao
order by tipo.nome, permissao.codigo;

-- Para cadastrar um usuario do Detran no banco:
-- 1. Gere o hash da senha no padrao usado pela aplicacao.
-- 2. Insira na tabela usuarios apontando para o tipo ADMIN.
--
-- insert into usuarios (
--   nome_usuario,
--   matricula,
--   password_hash,
--   id_tipo_usuario,
--   ativo
-- )
-- select
--   'Nome do Usuario',
--   '123456',
--   '<hash bcrypt>',
--   tipo.id,
--   true
-- from tipos_usuario tipo
-- where tipo.nome = 'ADMIN';
