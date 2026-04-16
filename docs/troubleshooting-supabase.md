# Troubleshooting Supabase Local

## Erro P1001 do Prisma

Erro observado:

```text
PrismaClientInitializationError: Can't reach database server at `db.<project-ref>.supabase.co:5432`
```

Esse erro indica que a aplicacao gerou o Prisma Client corretamente, mas nao conseguiu abrir conexao TCP com o Postgres.

No teste local deste projeto, o host direto `db.<project-ref>.supabase.co` resolveu apenas para IPv6. Em redes sem IPv6 funcional, o Prisma nao consegue alcançar a porta `5432` e retorna `P1001`.

## Correção recomendada para runtime via REST

Para evitar bloqueios de rede nas portas PostgreSQL, o backend pode usar a API REST/PostgREST do Supabase via HTTPS. Nesse modo, a API NestJS usa:

```env
SUPABASE_URL="https://[PROJECT_REF].supabase.co"
SUPABASE_SERVICE_ROLE_KEY="[SERVICE_ROLE_KEY]"
```

O `SUPABASE_SERVICE_ROLE_KEY` deve existir apenas no backend. Nunca use essa chave em frontend.

Com essa abordagem, `npm run dev` nao precisa abrir conexao TCP na porta `5432`; a comunicacao ocorre por HTTPS com a API do Supabase.

Valide a conectividade REST com:

```bash
npm run supabase:check
```

## Correção alternativa com PostgreSQL direto

Use a string do Supabase Session Pooler no `.env` local como `DATABASE_URL`:

```env
DATABASE_URL="postgresql://postgres.[PROJECT_REF]:[PASSWORD_URL_ENCODED]@[REGION].pooler.supabase.com:5432/postgres?schema=public"
```

Onde obter:

1. Abra o Supabase Dashboard.
2. Entre no projeto.
3. Clique em `Connect`.
4. Selecione `ORMs` / `Prisma`.
5. Copie a connection string de `Session pooler`.
6. Cole no `.env` como `DATABASE_URL`.

Configure tambem `DIRECT_URL` para o Prisma. Essa URL e usada em migrations e operacoes diretas. Use a string direta somente se a rede local tiver IPv6 funcional ou se o projeto Supabase tiver IPv4 add-on:

```env
DIRECT_URL="postgresql://postgres:[PASSWORD_URL_ENCODED]@db.[PROJECT_REF].supabase.co:5432/postgres?schema=public"
```

O ORM fica configurado assim:

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}
```

## Atenção com caracteres especiais na senha

Caracteres especiais precisam estar URL-encoded dentro da connection string.

Exemplos:

```text
@  -> %40
#  -> %23
%  -> %25
/  -> %2F
?  -> %3F
&  -> %26
```

Se a senha contiver `@`, a URL deve usar `%40` no lugar do caractere literal.

Exemplo de estrutura correta quando a senha termina com `@`:

```env
DATABASE_URL="postgresql://postgres.[PROJECT_REF]:[PASSWORD_SEM_@]%40@[REGION].pooler.supabase.com:5432/postgres?schema=public"
```

Estrutura incorreta:

```env
DATABASE_URL="postgresql://postgres.[PROJECT_REF]:[PASSWORD_COM_@]@[REGION].pooler.supabase.com:5432/postgres?schema=public"
```

Nesse caso, o parser da URL confunde parte da senha com o separador entre credenciais e host.

## Comandos úteis

Testar DNS e TCP no Windows:

```powershell
Resolve-DnsName db.[PROJECT_REF].supabase.co
Test-NetConnection db.[PROJECT_REF].supabase.co -Port 5432
Test-NetConnection [REGION].pooler.supabase.com -Port 5432
```

Se optar pelo Transaction Pooler, a porta costuma ser `6543` e a URL deve incluir `pgbouncer=true`. Para este backend NestJS, o padrão do projeto e usar o Session Pooler.

Ou pelo script do projeto:

```bash
npm run db:check
```

Validar Prisma depois de ajustar o `.env`:

```bash
npx prisma validate --schema prisma/schema.prisma
npm run dev
```

## Referências

- Supabase Docs: https://supabase.com/docs/reference/postgres/connection-strings
- Supabase Prisma Guide: https://supabase.com/docs/guides/database/prisma
