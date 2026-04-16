# Frontend Integrado ao Backend

O frontend React em `frontend/` consome endpoints reais do backend NestJS.

## Variaveis

Crie `frontend/.env` quando precisar alterar a URL da API:

```env
VITE_API_BASE_URL="http://localhost:3000"
```

## Execucao local

Aplicacao completa em uma porta:

```bash
npm run dev
```

Depois acesse:

```text
http://localhost:3000
```

URLs na mesma origem:

```text
Frontend: http://localhost:3000
Backend:  http://localhost:3000/api/v1
Swagger:  http://localhost:3000/docs
```

O comando `npm run dev` executa `frontend:build` antes de iniciar o Nest. Para desenvolvimento isolado do React com HMR ainda existe `npm run frontend:dev`, mas nesse modo o frontend roda pelo Vite.

## Endpoints usados pela interface

```text
GET  /api/v1/cadastros/municipios
GET  /api/v1/geocoding/endereco
GET  /api/v1/ocorrencias
POST /api/v1/ocorrencias
GET  /api/v1/ocorrencias/:id/patios-elegiveis
POST /api/v1/ocorrencias/:id/tentativas
POST /api/v1/tentativas/:id/resposta
GET  /api/v1/ocorrencias/:id/historico-acionamentos
```

## Regras no backend

A interface nao decide patio. Ela envia os dados da ocorrencia e chama o endpoint de selecao. O backend aplica:

```text
CONVENIO > ACT > RAIO
```

Depois aplica equidade apenas no conjunto final:

```text
menos acionamentos no periodo
maior tempo sem acionamento
menor distancia quando houver coordenadas
menor id
```

Toda tentativa e resposta e persistida em `acionamento_tentativas`, com evento de auditoria em `auditoria_eventos`.

## Geocodificacao de endereco

O formulario de ocorrencia recebe logradouro, numero, bairro, CEP e complemento. Ao sair dos campos principais ou clicar em `Buscar coordenadas`, o frontend chama:

```text
GET /api/v1/geocoding/endereco
```

O backend consulta o Nominatim/OpenStreetMap por HTTPS, com User-Agent configuravel:

```env
GEOCODING_USER_AGENT="patios-acionamentos-api/0.1 suporte@exemplo.sp.gov.br"
```

Ao criar a ocorrencia, o backend cria o registro em `enderecos` e associa a ocorrencia por FK real (`id_endereco`).
