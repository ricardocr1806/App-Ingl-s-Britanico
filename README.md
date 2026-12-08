# Inglês Britânico · Método do Diogo

App de estudo de inglês britânico (en-GB) para o Ricardo, feito a partir da especificação em
[`docs/ESPECIFICACAO.md`](docs/ESPECIFICACAO.md) e das telas aprovadas em [`docs/design/`](docs/design).
Interface em português; conteúdo e voz em inglês britânico. Mobile-first (390 px) e instalável como PWA.

## O que tem

| Tela | Rota | O que faz |
|---|---|---|
| **Hoje** | `/` | Saudação, sequência de dias, *Treino de hoje* montado sozinho (Revisar → Aula → Construir → Conversar), progresso CIC do bloco atual, expressão do dia |
| **Aula do Diogo** | `/aula?id=…` | Temas em chips, insight, vocabulário com pronúncia, uma frase por vez (Ouvir / Devagar), "Complete com a sua vida", correções do rascunho |
| **Construir** | `/construir` | Frase em PT → você fala em EN → correção: o que disse (riscado), forma certa com destaque, porquê, nota 0–10. A frase-alvo fica visível |
| **Interagir** | `/interagir` | Pergunta em EN (lida em voz britânica) → você responde falando |
| **Conversar** | `/conversar` | Diálogos dos blocos em balões, Tradução, Trocar papéis, Ouvir tudo, "Sua vez" por voz |
| **Revisar** | `/revisar` | Repetição espaçada: Errei (amanhã) / Difícil (3 dias) / Lembrei (7 dias), falar a frase em voz alta |
| **Falar** | `/falar` | Escolha do bloco (01–10) e do modo C · I · C |
| **Minhas aulas** | `/aulas` | Aulas, blocos, meu vocabulário (difíceis × fixadas), backup |
| **Adicionar aula** | `/aulas/nova` | Foto, PDF ou print → IA → prévia editável → salvar (vira temas, frases e cartões) |

Regras da especificação que o código segue:

- **Revisão espaçada (7.1)** em `src/lib/srs.ts`: Errei → 1 dia e "difícil"; Difícil → máx(3, ×1,2); Lembrei → 7 dias, depois ×2,5; fixa com 3 acertos seguidos e intervalo ≥ 21. Fila: vencidos, difíceis, até 10 novos, teto 20.
- **Erros voltam**: frase errada no Construir, Interagir ou Conversar faz o cartão dela voltar amanhã.
- **Cartões iniciais** gerados de todos os seeds (`seed/`): aula de 04/12, vocabulário e erros frequentes do aluno, aulas da LLS e as 90 frases dos blocos.
- **Correção honesta**: com IA, o Claude corrige em PT numa linha e avisa quando o erro pode ser da transcrição. Sem IA, a correção offline compara palavra por palavra e nunca aprova frase diferente da certa.

## Rodar no computador

```bash
npm install
```

```bash
cp .env.example .env.local
```

Coloque a sua `ANTHROPIC_API_KEY` em `.env.local` (crie em console.anthropic.com). Depois:

```bash
npm run dev
```

Abra http://localhost:3000. O microfone usa a Web Speech API: funciona no **Chrome** (Android e computador) e no **Safari** (iPhone). No Firefox use "Prefiro digitar".

Outros comandos: `npm test` (testes), `npm run lint`, `npm run build`, `npm run icones` (gera os ícones do PWA).

## Publicar (Cloudflare Workers)

O app roda no Worker `ingles-diogo`, em **https://ingles.ricardocastro.site**.

- `./scripts/publicar.sh` gera o build (OpenNext), envia os arquivos estáticos para o KV `ingles-diogo-assets`
  e publica o Worker com `wrangler.producao.jsonc`. Precisa de um token da Cloudflare em `CLOUDFLARE_API_TOKEN`.
- A chave da IA fica como segredo do Worker: painel da Cloudflare → *Workers & Pages → ingles-diogo →
  Settings → Variables and Secrets* → segredo `ANTHROPIC_API_KEY`.
- Teste local do build do Cloudflare: `npx opennextjs-cloudflare build && npx wrangler dev` (usa `wrangler.jsonc`).
- No celular, abra o endereço e use **Adicionar à tela de início** para instalar.

A importação de aula aceita até 4 MB por envio (fotos são reduzidas no próprio celular antes de enviar).

## Onde ficam os dados

Para o MVP, os dados do aluno ficam **no próprio aparelho** (localStorage), sem login nem banco. É o caminho mais
simples para um aluno só, e o app abre offline. Em **Minhas aulas → Backup e dados** dá para baixar um backup
(JSON) e restaurar em outro celular. O arquivo original da aula (foto/PDF) não é guardado, só o conteúdo extraído.

A especificação sugere Supabase; a camada de dados está isolada em `src/lib/store.ts` para trocar por Supabase
(Postgres + Storage para os arquivos) quando quiser sincronizar entre aparelhos.

## Estrutura

```
seed/                  conteúdo inicial (blocos, aula 04/12, perfil do aluno)
docs/                  especificação e telas de referência (não são executadas)
src/lib/               tipos, seeds → cartões, revisão espaçada, treino do dia, voz, store, IA
src/app/               telas (App Router) e rotas /api/avaliar, /api/importar-aula, /api/status
src/components/        componentes de interface e o treino de fala
public/sw.js           service worker (abre offline)
```

IA: `src/lib/ia-servidor.ts` usa o SDK oficial da Anthropic com saída estruturada (JSON validado por Zod),
modelo `claude-opus-5-5` (troque com `ANTHROPIC_MODEL`) e reserva automática se o modelo recusar por engano.
A chave fica só no servidor.

## Próximos passos sugeridos

- Supabase para sincronizar entre aparelhos e guardar o arquivo original da aula.
- Gravar o áudio e transcrever no servidor (Whisper ou similar) para mais precisão que a Web Speech API.
- Voz neural britânica no lugar da voz do sistema.
