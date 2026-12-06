#!/usr/bin/env python3
"""Gera .devcontainer/.seccomp-ai-jail.json a partir do perfil seccomp padrão
do Podman instalado no host, liberando apenas sethostname/setdomainname.

Por quê: o bwrap (ai-jail) cria um UTS namespace próprio e define o hostname da
jaula. O perfil padrão nega essas syscalls quando o container não tem
CAP_SYS_ADMIN (removida com --cap-drop=ALL). Sem CAP_SYS_ADMIN elas só têm
efeito dentro do namespace novo da jaula — nunca no container ou no host.

Roda no host via initializeCommand. Variável opcional: SECCOMP_BASE.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, ".seccomp-ai-jail.json")
CANDIDATES = [
    os.environ.get("SECCOMP_BASE", ""),
    "/usr/share/containers/seccomp.json",
    "/etc/containers/seccomp.json",
]
TARGET = {"sethostname", "setdomainname"}

base = next((p for p in CANDIDATES if p and os.path.isfile(p)), None)
if base is None:
    sys.exit("gen-seccomp: perfil seccomp padrão do Podman não encontrado; "
             "defina SECCOMP_BASE=/caminho/seccomp.json")

with open(base) as f:
    profile = json.load(f)

# Retira as syscalls-alvo de toda regra que não seja ALLOW (a regra ERRNO
# condicional a CAP_SYS_ADMIN prevaleceria sobre um ALLOW acrescentado).
rules = []
for rule in profile.get("syscalls", []):
    if rule.get("action") != "SCMP_ACT_ALLOW":
        names = [n for n in rule.get("names", []) if n not in TARGET]
        if not names:
            continue
        rule["names"] = names
    rules.append(rule)
rules.append({"names": sorted(TARGET), "action": "SCMP_ACT_ALLOW"})
profile["syscalls"] = rules

with open(OUT, "w") as f:
    json.dump(profile, f, indent=2)
print(f"gen-seccomp: {OUT} (base: {base})")
