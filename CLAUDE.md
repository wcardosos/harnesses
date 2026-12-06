# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## O que é

Sandboxes reutilizáveis (uma por stack) para rodar o Claude Code **sem prompts de permissão** com segurança. Não é uma aplicação: é uma imagem de container (Podman rootless) + um template de `.devcontainer` que é copiado para projetos. Todo o código, comentários e mensagens estão em **português** — mantenha assim.

Não há build de aplicação, lint nem suíte de testes. A verificação é feita pelo `harness-doctor`, que roda **dentro do container** de um projeto já inicializado.

## Comandos

```bash
bin/harness list                              # stacks e nome da imagem
bin/harness build react-spring                # podman build -> localhost/harness-react-spring:<VERSION>
bin/harness init react-spring ~/proj/app      # copia template/.devcontainer e troca __HARNESS_IMAGE__
```

No terminal do devcontainer (projeto aberto via "Reopen in Container"):

```bash
harness-doctor                                # verifica camada 1 (container) e camada 2 (jaula); exit != 0 se falhar
claude-jail --run <cmd>                       # roda qualquer comando sob a mesma política da jaula
HARNESS_JAIL_DRY_RUN=1 claude                 # mostra a invocação do ai-jail sem executar
harness-postgres start|stop|status|psql       # Postgres de uso humano (fora da jaula)
```

Para validar uma mudança em `stacks/<stack>/image/`, é preciso `harness build` + rebuild do devcontainer + `harness-doctor`. `bash -n` / `shellcheck` servem para checagem rápida dos scripts.

## Arquitetura

Duas camadas de isolamento:

1. **Container** (definido por `template/.devcontainer/devcontainer.json`): `--cap-drop=ALL`, `no-new-privileges`, `--userns=keep-id`, e um seccomp gerado **no host** por `gen-seccomp.py` (via `initializeCommand`, por isso o host precisa de `python3`). O script parte do perfil padrão do Podman e libera só `sethostname`/`setdomainname`, necessárias para o bwrap do ai-jail criar o UTS namespace.
2. **Jaula ai-jail** (aplicada por `image/rootfs/usr/local/bin/claude-jail`): `--no-network` + `--allow-host` por allowlist, `$HOME` descartável, `.git/hooks`, `.git/config`, `.devcontainer`, `.vscode` mapeados somente leitura.

Fluxo de execução do `claude`:
- O `Containerfile` remove o binário real do PATH e o liga em `/usr/local/lib/harness/claude-real`; `/usr/local/bin/claude` é um shim para `claude-jail`.
- `claude-jail` sobe sempre a partir da raiz do repo git, monta allowlist (`/etc/harness/allowlist` + `.devcontainer/allowlist.extra` do projeto), volumes persistentes (`/home/node/.claude` para login, `/home/node/.jail-cache` para Gradle/npm/pnpm/corepack/m2) e injeta `--dangerously-skip-permissions` salvo se `HARNESS_PROMPTS=1` ou `--permission-mode` for passado. `HARNESS_IN_JAIL=1` evita jaula aninhada.
- `jail-entry` roda dentro da jaula antes do comando: traduz `HTTPS_PROXY` do ai-jail para `JAVA_TOOL_OPTIONS` (a JVM ignora a variável) e gera `~/.m2/settings.xml` com proxy e repositório local no cache (Maven ignora as propriedades da JVM).

Conexões entre arquivos que precisam mudar juntas:
- Novo script em `rootfs/usr/local/bin` → adicionar ao `chmod` do `Containerfile`.
- Nova ferramenta de build com cache → env var em `claude-jail` apontando para `$JAIL_CACHE` (e, se precisar de proxy, tratar em `jail-entry`).
- Novo controle de segurança → adicionar verificação correspondente em `harness-doctor`.
- Mudança de versão de ferramenta (`ARG`s do `Containerfile`) → bump em `stacks/<stack>/VERSION` (define a tag da imagem) e na tabela do `README.md`.

## Invariantes de segurança (não quebrar)

- `github.com` **não** entra na allowlist (canal de exfiltração). Push é sempre humano; `managed-settings.json` nega `git push`/`git remote add|set-url` e zera a atribuição de commits.
- Commits na jaula usam a identidade git global do humano (`GIT_AUTHOR_*`/`GIT_COMMITTER_*`).
- O agente não alcança o Postgres do container (netns próprio); testes usam Postgres embutido (Zonky) na mesma major (17).
- Caches da jaula ficam separados dos do humano, para o agente não plantar init scripts que rodem nos builds de fora.
- Processos fora da jaula ignoram hooks e fsmonitor do repo (`remoteEnv` `GIT_CONFIG_*` → `core.hooksPath=/usr/local/share/harness/no-git-hooks`); tasks automáticas e autofetch do VS Code desligados.
- Tudo que o humano executa fora da jaula (`./gradlew bootRun`, `pnpm dev`) só tem a camada 1 como fronteira.

## Pendências conhecidas

Ainda não validados (ver `README.md`): `--userns=keep-id` junto com a jaula, `--map` somente leitura sobre caminhos do projeto gravável, persistência do login com `CLAUDE_CONFIG_DIR` + `--claude-dir` e a primeira execução interativa do ai-jail. As decisões de arquitetura estão no ADR `claude/adr-001-sandbox-container-ai-jail.md`, que fica fora deste repositório.
