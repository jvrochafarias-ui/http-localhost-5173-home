-- Saneamento opcional para ambientes criados a partir do schema.txt original.
-- Remove objetos que transferiam logica operacional para o banco.
-- A aplicacao TypeScript sera responsavel por updated_at, distancia, estatisticas e selecao por raio.

drop view if exists vw_estatisticas_patios;
drop function if exists fn_patios_por_raio(numeric, numeric, numeric, integer);
drop function if exists haversine_km(numeric, numeric, numeric, numeric);

drop trigger if exists trg_set_updated_at_tipos_usuario on tipos_usuario;
drop trigger if exists trg_set_updated_at_permissoes on permissoes;
drop trigger if exists trg_set_updated_at_usuarios on usuarios;
drop trigger if exists trg_set_updated_at_batalhoes on batalhoes;
drop trigger if exists trg_set_updated_at_municipios on municipios;
drop trigger if exists trg_set_updated_at_enderecos on enderecos;
drop trigger if exists trg_set_updated_at_municipio_batalhao on municipio_batalhao;
drop trigger if exists trg_set_updated_at_patios on patios;
drop trigger if exists trg_set_updated_at_convenios on convenios;
drop trigger if exists trg_set_updated_at_act on acordos_cooperacao_tecnica;
drop trigger if exists trg_set_updated_at_ocorrencias on ocorrencias;
drop trigger if exists trg_set_updated_at_acionamento_tentativas on acionamento_tentativas;

drop function if exists set_updated_at();
