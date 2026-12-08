# skeleton-react-node

Este arquivo orienta o Claude Code neste repositório.

## Visão geral

Monorepo pnpm com contrato OpenAPI _spec-first_:

- `contract/` (`@app/contract`): `openapi.yaml` é a fonte da verdade da API. Os
  tipos TypeScript (`src/schema.d.ts`) são gerados e não versionados.
- `apps/api/` (`@app/api`): backend Fastify 5, porta 3000. Monólito modular,
  Drizzle ORM sobre Postgres 17.
- `apps/web/` (`@app/web`): frontend Vite + React, porta 5173, com proxy de
  `/api` para o backend.

## Comandos

```bash
pnpm install
pnpm generate                 # contract/openapi.yaml -> contract/src/schema.d.ts
pnpm verify                   # generate, lint, typecheck, test, build (tudo)
pnpm test                     # todos os testes
pnpm --filter @app/api exec vitest run test/health.test.ts   # um arquivo
pnpm --filter @app/web exec vitest run src/pages/Home.test.tsx
pnpm lint                     # eslint, prettier --check e dependency-cruiser
pnpm format                   # prettier --write
pnpm typecheck
pnpm build

# Desenvolvimento (humano, fora da jaula do agente)
harness-postgres start        # Postgres 17 em localhost:5432, db app
pnpm db:migrate               # aplica apps/api/drizzle/
pnpm dev                      # api em :3000 e web em :5173
```

`DATABASE_URL` e `PORT` têm padrão para o `harness-postgres`. Para mudar, copie
`.env.example` para `.env` na raiz.

## Arquitetura

### Fluxo spec-first

1. Edite `contract/openapi.yaml`: path, `operationId` e schemas em
   `components/schemas`.
2. `pnpm generate` atualiza os tipos usados pelo backend e pelo frontend.
3. No backend, implemente o handler com o nome do `operationId`. O
   `fastify-openapi-glue` cria as rotas a partir do yaml, sob o prefixo `/api`,
   e valida a entrada pelos schemas. `buildApp` falha se uma operação não tem
   handler ou se um handler não tem operação.
4. No frontend, chame com `api.GET('/caminho')` (`src/api/client.ts`). Os
   paths gerados não têm o `/api`, que já está no `baseUrl`.

### Módulos do backend

Cada funcionalidade fica em `apps/api/src/modules/<nome>/`:

- `repository.ts`: acesso ao banco (Drizzle);
- `service.ts`: regra de negócio;
- `routes.ts`: handlers por `operationId`, tipados com
  `components['schemas']` de `@app/contract`;
- `index.ts`: API pública do módulo (ex.: `healthHandlers(db)`).

Um módulo só importa outro pelo `index.ts` dele. O `dependency-cruiser`
(`apps/api/.dependency-cruiser.cjs`, regra `no-cross-module-internals`) quebra
o `pnpm lint` se isso for violado, e também barra ciclos e imports que não
resolvem.

Para criar um módulo: copie `modules/health/`, exponha os handlers no
`index.ts` e acrescente o spread em `handlers` no `src/app.ts`.

### Banco

- Tabelas em `apps/api/src/db/schema.ts`. Depois de mudar, rode
  `pnpm db:generate`, que gera a migration SQL em `apps/api/drizzle/`
  (versionada, com `meta/`). Não edite migrations já aplicadas.
- O servidor não roda migrations no boot. Use `pnpm db:migrate`.
- Os testes do backend sobem um Postgres 17 embutido (`embedded-postgres`)
  por execução, aplicam as migrations e o descartam no final
  (`apps/api/test/global-setup.ts`). A URL chega aos testes por
  `inject('databaseUrl')`.

## Antes de commitar

```bash
pnpm verify
```

Hooks do git não rodam: o `verify` precisa passar antes de cada commit.
