#!/usr/bin/env bash
# Publica o app em https://ingles.ricardocastro.site (Cloudflare Workers).
# Precisa de um token da Cloudflare em CLOUDFLARE_API_TOKEN (na sessão do Claude, o proxy injeta).
set -euo pipefail
cd "$(dirname "$0")/.."
CONTA=8da9fa4b9b400831f74c8f9099550b7d
KV=055744a92ef44c46baae68c68a206019
export CLOUDFLARE_API_TOKEN="${CLOUDFLARE_API_TOKEN:-proxy-injected}"
export CLOUDFLARE_ACCOUNT_ID=$CONTA
# Marca desta publicação (o app recarrega sozinho quando ela muda).
export VERSAO_APP="$(date +%s)"

npx opennextjs-cloudflare build

# Envia os arquivos estáticos para o KV (em lotes).
python3 - "$KV" <<'PY'
import base64, json, os, sys
raiz = ".open-next/assets"
itens = []
for pasta, _, arquivos in os.walk(raiz):
    for a in arquivos:
        caminho = os.path.join(pasta, a)
        chave = os.path.relpath(caminho, raiz).replace(os.sep, "/")
        itens.append({"key": chave, "value": base64.b64encode(open(caminho, "rb").read()).decode(), "base64": True})
lotes = [itens[i:i + 200] for i in range(0, len(itens), 200)]
for n, lote in enumerate(lotes):
    json.dump(lote, open(f".open-next/kv-lote-{n}.json", "w"))
print(f"{len(itens)} arquivos em {len(lotes)} lote(s)")
PY
for lote in .open-next/kv-lote-*.json; do
  curl -sS --fail-with-body -X PUT \
    "https://api.cloudflare.com/client/v4/accounts/$CONTA/storage/kv/namespaces/$KV/bulk" \
    -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" \
    --data-binary "@$lote" > /dev/null
done

npx wrangler deploy --config wrangler.producao.jsonc
