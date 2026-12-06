# Ambiente: harness (sandbox)

Você roda dentro de uma jaula (ai-jail), dentro de um devcontainer Podman, **sem
prompts de permissão**: a jaula é a fronteira de segurança. As regras abaixo valem
para qualquer projeto neste ambiente. Não tente contorná-las; quando uma delas
impedir a tarefa, pare e explique ao humano o que precisa ser liberado e por quê.

## Rede

- Toda saída passa por um proxy com allowlist (`/etc/harness/allowlist` +
  `.devcontainer/allowlist.extra` do projeto). Outros hosts falham com erro de
  conexão ou 403 do proxy: isso é a política, não instabilidade.
- `github.com` está bloqueado de propósito. Dependências via git/GitHub, binários
  pré-compilados hospedados no GitHub e o `gh` não funcionam. Prefira pacotes do
  registro oficial da stack.
- Precisa de um host novo? Peça ao humano para adicioná-lo ao
  `.devcontainer/allowlist.extra` (você não pode editar esse arquivo).

## Git

- Commits são permitidos e já saem com a identidade do humano. Não altere
  `user.name`/`user.email` nem adicione `Co-Authored-By`.
- `git push` e `git remote add|set-url` são negados: o push é sempre do humano.
- Hooks do git não rodam (nem dentro nem fora da jaula); instaladores de hooks
  (husky etc.) podem falhar, e tudo bem. Rode você mesmo lint e testes antes de
  commitar.

## Somente leitura

`.devcontainer/`, `.vscode/`, `.git/hooks/` e `.git/config` são somente leitura
para você. Mudanças nesses caminhos são do humano.

## Banco e serviços

- O Postgres do container (`localhost:5432`) **não** é alcançável da jaula (rede
  própria). Não tente conectar nem rodar `harness-postgres`.
- Testes que precisam de banco usam Postgres embutido, na mesma major do
  container (`ls /usr/lib/postgresql`).
- Servidores que você sobe na jaula não são vistos pelo humano nem pelo navegador
  dele, e vice-versa. Para validar, use testes automatizados ou requisições de
  dentro da jaula (`curl localhost:<porta>`).

## Ambiente efêmero

- O `$HOME` é descartável a cada execução: nada fora do projeto persiste.
- Caches de dependências já apontam para um volume persistente via variáveis de
  ambiente (`npm_config_cache`, `COREPACK_HOME` etc.); não as altere.
- Sem root, `sudo` ou `apt-get`. Ferramenta de sistema faltando é mudança na
  imagem do harness: peça ao humano.
