# Etapas 1 a 5 - Arquitetura, Pastas, Banco, Migrations e ORM

## 1. Arquitetura proposta

O backend foi iniciado em NestJS com TypeScript, Prisma ORM e PostgreSQL/Supabase. A escolha preserva uma arquitetura corporativa modular, com controllers finos, services concentrando regras de negócio e repositories encapsulando consultas. Nesta etapa foram criadas somente a base de infraestrutura e a modelagem ORM; DTOs, autenticação, services de seleção, controllers e testes ficam para as próximas etapas.

Decisão central: o banco será usado para persistência, integridade e consulta. As regras de seleção de pátio, equidade, ACT, convênio, raio, tentativas, distribuição, distância Haversine e auditoria operacional serão implementadas no backend TypeScript. A modelagem evita stored procedures, RPCs, SQL functions, triggers de regra e views operacionais.

O `schema.txt` existente foi usado como base das tabelas, mas foram identificados objetos incompatíveis com a regra arquitetural:

- `set_updated_at()` e triggers de `updated_at`;
- `haversine_km()`;
- `fn_patios_por_raio()`;
- `vw_estatisticas_patios`.

Esses objetos não foram reproduzidos na migration estrutural. Foi criada uma migration opcional de saneamento para remover esses objetos em ambientes que tenham sido criados diretamente pelo `schema.txt` original.

## 2. Estrutura de pastas

```text
.
├── docs/
│   └── etapas-01-a-05.md
├── prisma/
│   ├── schema.prisma
│   └── migrations/
│       ├── 0001_baseline_supabase_schema/
│       │   └── migration.sql
│       └── 0002_remove_database_business_logic/
│           └── migration.sql
├── src/
│   ├── app.module.ts
│   ├── main.ts
│   ├── common/
│   ├── infra/
│   │   └── database/
│   │       ├── prisma.module.ts
│   │       └── prisma.service.ts
│   └── modules/
│       ├── acessos/
│       ├── acionamentos/
│       ├── acordos-cooperacao-tecnica/
│       ├── auditoria/
│       ├── auth/
│       ├── batalhoes/
│       ├── convenios/
│       ├── enderecos/
│       ├── municipios/
│       ├── ocorrencias/
│       ├── patios/
│       ├── relatorios/
│       └── usuarios/
├── .env.example
├── nest-cli.json
├── package.json
├── tsconfig.build.json
└── tsconfig.json
```

Os módulos foram separados por domínio de negócio. A camada `infra/database` expõe o `PrismaService` globalmente, sem colocar consultas ou regras nela. Nas próximas etapas, cada módulo receberá controllers, services, repositories e DTOs próprios.

## 3. Schema/modelagem do banco

A modelagem segue as tabelas existentes no Supabase:

- Segurança: `usuarios`, `tipos_usuario`, `permissoes`, `tipos_usuario_permissoes`.
- Territorial: `batalhoes`, `municipios`, `municipio_batalhao`, `enderecos`.
- Pátios: `patios`, `patio_tipos_veiculo`, `historico_status_patios`.
- Regras territoriais cadastrais: `convenios`, `acordos_cooperacao_tecnica`.
- Operação: `ocorrencias`, `acionamento_tentativas`.
- Auditoria: `auditoria_eventos`.

Enums mapeados:

- `status_patio_enum`: `ATIVO`, `INATIVO`, `SUSPENSO`.
- `status_ocorrencia_enum`: `ABERTA`, `EM_PROCESSAMENTO`, `FINALIZADA`, `CANCELADA`.
- `situacao_tentativa_enum`: `PENDENTE`, `ACEITO`, `RECUSADO`, `NAO_ATENDIDO`, `EXPIRADO`, `CANCELADO`.
- `criterio_acionamento_enum`: `CONVENIO`, `ACT`, `RAIO`.
- `origem_ocorrencia_enum`: `COPOM`, `MANUAL`, `INTEGRACAO`.
- `tipo_veiculo_enum`: `AUTOMOVEL`, `MOTOCICLETA`, `PESADO`, `OUTRO`.

Pontos de integridade mantidos no banco:

- FKs reais para endereços, municípios, batalhões, usuários, pátios e ocorrências.
- Chaves únicas para matrícula, CNPJ, número de ocorrência e vínculos naturais relevantes.
- Constraints de formato e domínio para CEP, CNPJ, latitude, longitude, datas e ordem de tentativa.
- Índices para consultas de ocorrência por município/batalhão/data, convênios por município/pátio, ACT por origem/destino, tentativas por ocorrência/pátio/situação/critério e auditoria por entidade/registro.

Pontos deliberadamente fora do banco:

- cálculo de distância;
- busca por raio;
- equidade;
- escolha entre convênio, ACT e raio;
- estatísticas operacionais;
- atualização automática por trigger de `updated_at`;
- qualquer regra de fluxo de tentativa.

## 4. Migrations

Foram criadas duas migrations:

`prisma/migrations/0001_baseline_supabase_schema/migration.sql`

Contém a estrutura base do banco sem funções, triggers ou views. Essa migration é útil para ambientes novos. Como o Supabase informado já tem tabelas criadas, ela deve ser tratada como baseline ao adotar Prisma Migrate, para não tentar recriar objetos já existentes.

`prisma/migrations/0002_remove_database_business_logic/migration.sql`

Remove objetos vindos do `schema.txt` original que deslocavam lógica para o banco:

- `vw_estatisticas_patios`;
- `fn_patios_por_raio`;
- `haversine_km`;
- triggers de `updated_at`;
- `set_updated_at`.

Essa migration deve ser aplicada com cautela em ambiente já existente, após validação de dependências externas. Para este sistema, a remoção é coerente: estatísticas, distância, raio e `updated_at` serão resolvidos pelo backend TypeScript/Prisma.

## 5. Entidades/modelos ORM

O arquivo `prisma/schema.prisma` define os modelos Prisma usando nomes idiomáticos em TypeScript e `@@map`/`@map` para preservar os nomes físicos do banco em snake_case.

Exemplos de decisões:

- `Usuario` mapeia `usuarios`.
- `TipoUsuario` mapeia `tipos_usuario`.
- `AcordoCooperacaoTecnica` mapeia `acordos_cooperacao_tecnica`.
- `AcionamentoTentativa` mapeia `acionamento_tentativas`.
- campos `created_at` e `updated_at` são expostos como `createdAt` e `updatedAt`.

As relações foram modeladas explicitamente:

- `Usuario` pertence a `TipoUsuario`.
- `TipoUsuario` possui permissões por tabela associativa `TipoUsuarioPermissao`.
- `Patio` possui `Endereco`, tipos de veículo, convênios, histórico de status e tentativas.
- `Ocorrencia` pertence a município, pode ter batalhão, endereço e usuário criador.
- `AcionamentoTentativa` liga ocorrência, pátio e usuário responsável.
- `AcordoCooperacaoTecnica` referencia município de origem e município de destino com relações nomeadas.

Próximo passo arquitetural natural: implementar repositories e services, começando por `PatioSelectionService`, `EquidadeService`, `DistanciaService`, `AcionamentoService` e `AuditoriaService`, mantendo os controllers finos e documentados via Swagger.
