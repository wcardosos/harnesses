# harnesses

Sandboxes reutilizáveis para rodar o Claude Code **sem prompts de permissão**
com segurança, uma por stack. Decisões e evidências:
`claude/adr-001-sandbox-container-ai-jail.md` (projeto Harness).

## Modelo

```
host (Linux, Podman rootless)
└── container  ← camada 1: ambiente reproduzível + fronteira com o host
    │            cap-drop ALL, no-new-privileges, seccomp customizado
    ├── VS Code Server, extensões, seu terminal, Postgres de dev
    └── ai-jail  ← camada 2: onde o agente vive
        └── claude   egress só pela allowlist, $HOME descartável,
                     .git/hooks .git/config .devcontainer .vscode somente leitura
```

Todo `claude` passa pela jaula: o binário real sai do PATH e o comando
`claude` é um shim para `claude-jail`. O Claude Code é usado pelo terminal
(a extensão do VS Code não faz parte do harness).

## Pré-requisitos no host

- Linux com Podman rootless (≥ 4.3) e `python3` **no host**: o
  `.devcontainer/gen-seccomp.py` roda na sua máquina (initializeCommand),
  antes de o container existir. A imagem não precisa de Python.
- VS Code + extensão Dev Containers, com nas configurações **de usuário**:
  ```json
  "dev.containers.dockerPath": "podman"
  ```

## Uso

```bash
bin/harness build react-spring                 # uma vez por versão da stack
bin/harness init react-spring ~/projetos/app   # instala o .devcontainer
bin/harness new react-node ~/projetos/app app  # projeto novo a partir do esqueleto
```

O `init` instala só o `.devcontainer` num projeto que já existe. O `new` cria o
diretório a partir do esqueleto da stack (`stacks/<stack>/skeleton/`, se
houver), troca o nome do esqueleto pelo nome informado
(`^[a-z][a-z0-9-]*$`), roda o `init` e um `git init` sem commit. O esqueleto é
copiado uma vez: daí em diante o código é do projeto.

Stacks disponíveis: `react-spring` e `react-node` (`bin/harness list`).

O template traz `"image": "__HARNESS_IMAGE__"`; o `harness init` troca pelo
nome da imagem construída (`localhost/harness-react-spring:<versão>`).

Abra o projeto no VS Code → **Dev Containers: Reopen in Container**. No terminal
do container:

```bash
harness-doctor      # verifica as duas camadas — rode após o primeiro build
claude              # já roda dentro da jaula e sem prompts de permissão
```

## CLAUDE.md

São dois arquivos com papéis separados:

- **Regras do ambiente** (`/etc/claude-code/CLAUDE.md`, na imagem): explicam ao
  agente a jaula (allowlist, sem push, Postgres inalcançável, caminhos somente
  leitura, `$HOME` descartável). O Claude Code carrega esse caminho sozinho como
  instrução gerenciada, em qualquer projeto, e o agente não consegue editá-lo.
  O conteúdo é o mesmo em todas as stacks.
- **Modelo do projeto** (`template/CLAUDE.md`): o `harness init` copia para o
  projeto só se ele ainda não tiver um. Traz seções a preencher (ou rode
  `/init` no `claude`) e não repete as regras do ambiente.

O `claude` abre com `--dangerously-skip-permissions` por padrão: a jaula é a
fronteira. Para outro modo, passe `--permission-mode <modo>` ou rode com
`HARNESS_PROMPTS=1 claude`.

## Stack react-spring (0.1.7)

| Item | Versão |
|---|---|
| Base | `node:24-bookworm-slim` |
| Java | Temurin 25 |
| Front | Node 24 + pnpm (corepack) |
| Build do backend | Maven (via Maven Wrapper do projeto; a imagem não instala Maven) |
| Postgres | 17 (uso humano, fora da jaula) |
| ai-jail | v3.7.1 |
| Claude Code | 2.1.337 |

- **Allowlist** da imagem: `/etc/harness/allowlist`. Extras por projeto:
  `.devcontainer/allowlist.extra`. `github.com` fica de fora de propósito.
- **Banco:** o agente não alcança o Postgres do container. Testes que tocam
  banco usam Postgres embutido (Zonky ou similar), com a mesma major (17).
- **Push:** sempre fora da jaula (você). O agente só faz commit.
- **Caches da jaula** (Maven, npm, pnpm, corepack) ficam em volume separado
  dos seus, para o agente não plantar init scripts que rodem nos seus builds.

## Stack react-node (0.2.0)

Frontend React e backend Node com framework livre (Express, Nest, Fastify,
Hono etc.). Os mesmos controles da react-spring, sem a JVM.

| Item | Versão |
|---|---|
| Base | `node:24-bookworm-slim` |
| Front e back | Node 24 + pnpm (corepack) |
| Módulos nativos | `python3`, `make`, `g++` (node-gyp) |
| Postgres | 17 (uso humano, fora da jaula) |
| ai-jail | v3.7.1 |
| Claude Code | 2.1.337 |

- **Allowlist:** registry do npm e `nodejs.org` (headers do node-gyp).
  Ferramentas que baixam binários de fora do npm (engines do Prisma,
  browsers do Playwright, binários pré-compilados hospedados no GitHub)
  precisam de host em `.devcontainer/allowlist.extra` ou caem na compilação
  do fonte. Os do GitHub não têm saída: `github.com` continua fora.
- **Proxy no Node:** o `fetch`/`http` nativo só usa `HTTPS_PROXY` com
  `NODE_USE_ENV_PROXY=1`. O `jail-entry` liga a variável e põe `localhost`
  no `NO_PROXY`, para testes contra servidor local não passarem pelo proxy.
- **Banco:** o agente não alcança o Postgres do container. Testes que tocam
  banco usam Postgres embutido distribuído pelo npm (`embedded-postgres`,
  ou PGlite), com a mesma major (17).
- **Portas:** 3000 (backend) e 5173 (Vite).

### Esqueleto (`harness new react-node`)

Monorepo pnpm em `stacks/react-node/skeleton/`:

- `contract/`: contrato OpenAPI 3.1 _spec-first_. Os tipos TypeScript são
  gerados com `openapi-typescript`.
- `apps/api/`: Fastify 5 com `fastify-openapi-glue`, que gera as rotas a partir
  do contrato sob `/api`. É um monólito modular: o `dependency-cruiser` proíbe
  importar internos de outro módulo. Usa Drizzle ORM e testes com Vitest sobre
  `embedded-postgres` 17.
- `apps/web/`: Vite + React + React Router, com cliente `openapi-fetch`
  tipado pelo contrato.

`pnpm verify` roda generate, lint, typecheck, test e build. Para usar outro
framework de backend, crie o projeto do seu jeito e rode só o `harness init`.

## O que roda fora da jaula

Tudo que **você** executa no container (`./mvnw spring-boot:run`, `pnpm dev`, `node`, testes)
roda código que o agente escreveu, com a rede livre do container. Nesses casos
a fronteira é só a camada 1. O harness evita apenas a execução **silenciosa**
(hooks do git, tasks automáticas, rebuild do devcontainer).
Consequência: hooks do git (husky etc.) não rodam fora da jaula; a verificação
fica com o `verify` do harness.

## Ainda não validado

- `--userns=keep-id` junto com a jaula (o spike rodou sem ele).
- Sobreposição somente leitura (`--map`) sobre caminhos do projeto gravável.
- Persistência do login com `CLAUDE_CONFIG_DIR` + `--claude-dir`.
- Primeira execução interativa do ai-jail (pode pedir configuração).

O `harness-doctor` cobre os três primeiros. O último: rodar `claude` no terminal.
