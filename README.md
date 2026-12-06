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
```

O template traz `"image": "__HARNESS_IMAGE__"`; o `harness init` troca pelo
nome da imagem construída (`localhost/harness-react-spring:<versão>`).

Abra o projeto no VS Code → **Dev Containers: Reopen in Container**. No terminal
do container:

```bash
harness-doctor      # verifica as duas camadas — rode após o primeiro build
claude              # já roda dentro da jaula e sem prompts de permissão
```

O `claude` abre com `--dangerously-skip-permissions` por padrão: a jaula é a
fronteira. Para outro modo, passe `--permission-mode <modo>` ou rode com
`HARNESS_PROMPTS=1 claude`.

## Stack react-spring (0.1.3)

| Item | Versão |
|---|---|
| Base | `node:24-bookworm-slim` |
| Java | Temurin 25 |
| Front | Node 24 + pnpm (corepack) |
| Postgres | 17 (uso humano, fora da jaula) |
| ai-jail | v3.7.1 |
| Claude Code | 2.1.337 |

- **Allowlist** da imagem: `/etc/harness/allowlist`. Extras por projeto:
  `.devcontainer/allowlist.extra`. `github.com` fica de fora de propósito.
- **Banco:** o agente não alcança o Postgres do container. Testes que tocam
  banco usam Postgres embutido (Zonky ou similar), com a mesma major (17).
- **Push:** sempre fora da jaula (você). O agente só faz commit.
- **Caches da jaula** (Gradle, npm, pnpm, corepack) ficam em volume separado
  dos seus, para o agente não plantar init scripts que rodem nos seus builds.

## O que roda fora da jaula

Tudo que **você** executa no container (`./gradlew bootRun`, `pnpm dev`, testes)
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
