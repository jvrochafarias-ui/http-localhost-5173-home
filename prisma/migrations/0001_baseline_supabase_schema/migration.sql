-- Baseline estrutural para o banco PostgreSQL/Supabase.
-- Esta migration replica apenas estruturas persistentes permitidas:
-- tabelas, enums, chaves, indices, constraints e relacionamentos.
-- Nao cria stored procedures, functions, triggers, RPCs ou views.

create type status_patio_enum as enum ('ATIVO', 'INATIVO', 'SUSPENSO');
create type status_ocorrencia_enum as enum ('ABERTA', 'EM_PROCESSAMENTO', 'FINALIZADA', 'CANCELADA');
create type situacao_tentativa_enum as enum ('PENDENTE', 'ACEITO', 'RECUSADO', 'NAO_ATENDIDO', 'EXPIRADO', 'CANCELADO');
create type criterio_acionamento_enum as enum ('CONVENIO', 'ACT', 'RAIO');
create type origem_ocorrencia_enum as enum ('COPOM', 'MANUAL', 'INTEGRACAO');
create type tipo_veiculo_enum as enum ('AUTOMOVEL', 'MOTOCICLETA', 'PESADO', 'OUTRO');

create table tipos_usuario (
  id bigint generated always as identity primary key,
  nome text not null unique,
  descricao text,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table permissoes (
  id bigint generated always as identity primary key,
  codigo text not null unique,
  descricao text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table tipos_usuario_permissoes (
  id_tipo_usuario bigint not null references tipos_usuario(id) on delete cascade,
  id_permissao bigint not null references permissoes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (id_tipo_usuario, id_permissao)
);

create table usuarios (
  id bigint generated always as identity primary key,
  nome_usuario text not null,
  matricula text not null unique,
  password_hash text not null,
  id_tipo_usuario bigint not null references tipos_usuario(id) on delete restrict,
  ativo boolean not null default true,
  ultimo_login timestamptz,
  tentativas_login integer not null default 0 check (tentativas_login >= 0),
  bloqueado_ate timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table batalhoes (
  id bigint generated always as identity primary key,
  nome_batalhao text not null,
  sigla text unique,
  contato_batalhao text,
  comando text,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table municipios (
  id bigint generated always as identity primary key,
  nome_municipio text not null,
  uf char(2) not null,
  codigo_ibge text unique,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_municipio_nome_uf unique (nome_municipio, uf)
);

create table enderecos (
  id bigint generated always as identity primary key,
  logradouro text not null,
  numero text,
  complemento text,
  bairro text,
  cep text,
  id_municipio bigint not null references municipios(id) on delete restrict,
  latitude numeric(9,6),
  longitude numeric(9,6),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_endereco_latitude check (latitude is null or (latitude >= -90 and latitude <= 90)),
  constraint chk_endereco_longitude check (longitude is null or (longitude >= -180 and longitude <= 180)),
  constraint chk_endereco_cep check (cep is null or cep ~ '^[0-9]{8}$')
);

alter table batalhoes
  add column id_endereco bigint unique references enderecos(id) on delete set null;

create table municipio_batalhao (
  id bigint generated always as identity primary key,
  id_municipio bigint not null references municipios(id) on delete cascade,
  id_batalhao bigint not null references batalhoes(id) on delete cascade,
  data_inicio date not null default current_date,
  data_fim date,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_municipio_batalhao_datas check (data_fim is null or data_fim >= data_inicio)
);

create unique index ux_municipio_batalhao_ativo
on municipio_batalhao (id_municipio, id_batalhao, data_inicio);

create table patios (
  id bigint generated always as identity primary key,
  nome_patio text not null,
  cnpj text not null unique,
  contato_primario text,
  contato_secundario text,
  email text,
  status status_patio_enum not null default 'ATIVO',
  aceita_acionamento_automatico boolean not null default true,
  capacidade_maxima integer check (capacidade_maxima is null or capacidade_maxima >= 0),
  observacao text,
  id_endereco bigint not null unique references enderecos(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_patio_cnpj check (cnpj ~ '^[0-9]{14}$')
);

create table patio_tipos_veiculo (
  id bigint generated always as identity primary key,
  id_patio bigint not null references patios(id) on delete cascade,
  tipo_veiculo tipo_veiculo_enum not null,
  created_at timestamptz not null default now(),
  constraint uq_patio_tipo_veiculo unique (id_patio, tipo_veiculo)
);

create table historico_status_patios (
  id bigint generated always as identity primary key,
  id_patio bigint not null references patios(id) on delete cascade,
  status_anterior status_patio_enum,
  status_novo status_patio_enum not null,
  motivo text,
  alterado_por bigint references usuarios(id) on delete set null,
  alterado_em timestamptz not null default now()
);

create table convenios (
  id bigint generated always as identity primary key,
  id_patio bigint not null references patios(id) on delete cascade,
  id_municipio bigint not null references municipios(id) on delete restrict,
  numero_convenio text,
  data_inicio date not null,
  data_fim date,
  ativo boolean not null default true,
  prioridade integer not null default 1 check (prioridade > 0),
  observacao text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_convenio_datas check (data_fim is null or data_fim >= data_inicio)
);

create index ix_convenios_municipio on convenios(id_municipio);
create index ix_convenios_patio on convenios(id_patio);

create table acordos_cooperacao_tecnica (
  id bigint generated always as identity primary key,
  id_municipio_origem bigint not null references municipios(id) on delete restrict,
  id_municipio_destino bigint not null references municipios(id) on delete restrict,
  numero_instrumento text,
  data_inicio date not null,
  data_fim date,
  ativo boolean not null default true,
  observacao text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_act_municipios_diferentes check (id_municipio_origem <> id_municipio_destino),
  constraint chk_act_datas check (data_fim is null or data_fim >= data_inicio)
);

create index ix_act_origem on acordos_cooperacao_tecnica(id_municipio_origem);
create index ix_act_destino on acordos_cooperacao_tecnica(id_municipio_destino);

create table ocorrencias (
  id bigint generated always as identity primary key,
  numero_ocorrencia text not null unique,
  origem origem_ocorrencia_enum not null default 'COPOM',
  data_hora_ocorrencia timestamptz not null,
  id_municipio_ocorrencia bigint not null references municipios(id) on delete restrict,
  id_batalhao_responsavel bigint references batalhoes(id) on delete set null,
  id_endereco bigint references enderecos(id) on delete set null,
  latitude numeric(9,6),
  longitude numeric(9,6),
  descricao text,
  status status_ocorrencia_enum not null default 'ABERTA',
  criada_por bigint references usuarios(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_ocorrencia_latitude check (latitude is null or (latitude >= -90 and latitude <= 90)),
  constraint chk_ocorrencia_longitude check (longitude is null or (longitude >= -180 and longitude <= 180))
);

create index ix_ocorrencias_municipio on ocorrencias(id_municipio_ocorrencia);
create index ix_ocorrencias_batalhao on ocorrencias(id_batalhao_responsavel);
create index ix_ocorrencias_data_hora on ocorrencias(data_hora_ocorrencia);

create table acionamento_tentativas (
  id bigint generated always as identity primary key,
  id_ocorrencia bigint not null references ocorrencias(id) on delete cascade,
  id_patio bigint not null references patios(id) on delete restrict,
  ordem_tentativa integer not null check (ordem_tentativa > 0),
  criterio_aplicado criterio_acionamento_enum not null,
  distancia_km numeric(10,3),
  data_hora_envio timestamptz not null default now(),
  data_hora_resposta timestamptz,
  situacao situacao_tentativa_enum not null default 'PENDENTE',
  motivo_recusa text,
  resposta_observacao text,
  id_usuario_responsavel bigint references usuarios(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_tentativa_ocorrencia_ordem unique (id_ocorrencia, ordem_tentativa)
);

create index ix_acionamento_tentativas_ocorrencia on acionamento_tentativas(id_ocorrencia);
create index ix_acionamento_tentativas_patio on acionamento_tentativas(id_patio);
create index ix_acionamento_tentativas_situacao on acionamento_tentativas(situacao);
create index ix_acionamento_tentativas_criterio on acionamento_tentativas(criterio_aplicado);

create table auditoria_eventos (
  id bigint generated always as identity primary key,
  entidade text not null,
  id_registro bigint,
  acao text not null,
  descricao text,
  dados_antes jsonb,
  dados_depois jsonb,
  realizado_por bigint references usuarios(id) on delete set null,
  realizado_em timestamptz not null default now()
);

create index ix_auditoria_eventos_entidade on auditoria_eventos(entidade);
create index ix_auditoria_eventos_registro on auditoria_eventos(id_registro);
