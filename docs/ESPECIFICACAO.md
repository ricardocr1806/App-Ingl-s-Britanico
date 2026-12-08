# App de Inglês Britânico — Método do Diogo (CIC)

> **Para o Claude Code:** este pacote é a especificação completa de um app de estudo de inglês britânico para um aluno só (Ricardo). Leia este arquivo inteiro, depois `seed/` e `design/`. Construa o MVP na ordem da seção 9. Interface em **português do Brasil**; conteúdo de estudo em **inglês britânico (en-GB)**.

---

## 1. Objetivo

Ricardo faz uma mentoria de inglês britânico com o professor Diogo (Inglês ÉUKnal). O método não segue níveis: ensina o inglês do dia a dia da vida real dele, inclusive estruturas avançadas. A cada aula, Ricardo recebe um rascunho (PDF, foto ou print).

O app precisa:
1. **Guardar cada aula** que ele envia e transformar o conteúdo em frases, cartões de revisão e diálogos.
2. **Fazer ele revisar todo dia** com repetição espaçada, para lembrar as palavras.
3. **Fazer ele falar**: ele fala em voz alta, o app corrige e explica o porquê.
4. Ser **rápido**: cerca de 20 minutos por dia, no celular.

## 2. O método CIC (base pedagógica)

| Etapa | Pergunta-chave | No app |
|---|---|---|
| **C — Construir** | Como fica em inglês o que eu penso em português? | Tela *Construir*: aparece a frase em PT, ele fala em EN, o app corrige |
| **I — Interagir** | Entendo a pergunta e sei responder? | Pergunta em EN (áudio) → ele responde falando |
| **C — Conversar** | Consigo manter uma conversa? | Tela *Conversar*: diálogos com personagens da vida dele, alternando papéis |

Treino em 3 pilares: **falar, escrever, ouvir**. A prioridade é usar o que aprendeu, não a quantidade de conteúdo.
Personagens da mentoria: Carol (esposa), Carlos (sócio), Laura (sócia), Vanusa e Beto (parceiros).

## 3. Regras pedagógicas (obrigatórias)

- **Revisar antes de exercitar.** Toda aula abre com o "insight" e os exemplos traduzidos. Só depois vem o exercício.
- **Uma frase por vez.** Nunca uma bateria de perguntas na tela.
- **A frase-alvo fica sempre visível** por escrito, inclusive depois da correção. Formato: inglês em cima, português embaixo, pronúncia aproximada abaixo (quando houver).
- **Correção honesta.** Mostrar o que ele disse, a forma certa e o porquê em 1 linha. Nunca aprovar uma frase errada.
- **Nota de 0 a 10 por tentativa.**
- **Inglês britânico** em tudo: favourite, colour, autumn, trousers, ring (ligar), shop, at the weekend. A voz de leitura é en-GB.
- **Erros recorrentes voltam** na revisão até fixar (ver `seed/aluno_ricardo.json`).

## 4. Telas (referência visual em `design/`)

Os arquivos `design/*.dc.html` são a interface aprovada, feita num canvas de design. Eles usam uma sintaxe de template própria (`{{...}}`, `<sc-for>`, `<sc-if>`, `class Component extends DCLogic`). **Não execute esses arquivos.** Use como referência fiel de layout, cores, textos e comportamento, e recrie em componentes da stack escolhida. A tela é mobile, de 390×844.

| # | Arquivo | Tela | O que faz |
|---|---|---|---|
| 1 | `Main.dc.html` | **Hoje** | Saudação em inglês, sequência de dias, "Treino de hoje" (Revisar → Aula → Construir → Conversar, ~5 min cada), progresso CIC do bloco atual, expressão do dia |
| 2 | `Aula.dc.html` | **Aula do Diogo** | Temas da aula em chips; insight do tema; cartão da frase (EN/PT/pronúncia + Ouvir / Devagar); exercício "Complete com a sua vida"; botão "Falar as frases desta parte" |
| 3 | `Construir.dc.html` | **Construir (fala)** | Frase em PT + dica; microfone grande; feedback: você disse (riscado) → forma certa (partes corrigidas em destaque) → porquê; nota; Repetir / Próxima |
| 4 | `Revisao.dc.html` | **Revisão diária** | Cartão PT → revelar EN + pronúncia + frase de exemplo; "Falar a frase em voz alta"; botões **Errei (amanhã) / Difícil (3 dias) / Lembrei (7 dias)** |
| 5 | `Conversar.dc.html` | **Conversar** | Diálogo em balões (personagem × você); botões Tradução / Trocar papéis / Ouvir tudo; cartão "Sua vez" com a fala em PT e microfone |
| 6 | `Aulas.dc.html` | **Minhas aulas** | "Adicionar aula" (foto, PDF ou print); lista de aulas; "Meu vocabulário" (ainda difíceis × já fixadas) |

Navegação inferior: **Hoje · Aulas · Revisar · Falar**.

### Design tokens
- Fundo `#F3F2EE` · superfície `#FFFFFF` · tinta (navy) `#14213D` · texto secundário `#5A6175` · bordas `#DDDAD2` / `#ECEAE4` · navy suave `#E6E9F2`
- Acento (vermelho britânico) `#C8102E` · acento suave `#FBE7EA` · texto sobre navy `#C9CFDD`
- Fontes: **Space Grotesk** (títulos, 600–700) e **Inter** (texto, 400–600)
- Raios: cartões 20px, botões 12–16px, chips 999px. Alvos de toque ≥ 44px.
- Ícones: traço simples (estilo Lucide), sem emoji.

## 5. Conteúdo inicial (`seed/`)

- `mentoria_blocos.json`: os 10 blocos da mentoria, cada um com 9 frases (construir), 9 perguntas e respostas (interagir) e 3 diálogos completos (conversar). São 90 + 90 + 30.
- `aula_2026-12-04_diogo.json`: a primeira aula do Diogo, com 9 temas (wake up/get up, have got, sort out, modais, will, going to × will, would, say/tell/talk, pronúncia). **Este é o formato-padrão de uma aula.**
- `aluno_ricardo.json`: perfil, vocabulário (difíceis, fixadas, aprendendo), erros frequentes e frases das aulas da LLS (aulas 05 e 08).

Ao iniciar o banco, gere os cartões de revisão a partir de todos os seeds.

## 6. Modelo de dados (sugestão)

```
Aula        { id, professor, data, titulo, origem_arquivo_url, temas[] }
Tema        { id, aula_id, n, titulo, insight, vocab[], frases[], completar?, pratica[] }
Frase       { id, en, pt, pron?, origem (aula|bloco|lls|manual), tema_id?, bloco_id? }
Bloco       { id, titulo, construir[Frase], interagir[{pergunta_en, pergunta_pt, resposta_en, resposta_pt}], conversar[Dialogo] }
Dialogo     { id, bloco_id, titulo, falas[{quem, en, pt}] }
Cartao      { id, frente_pt, verso_en, pron?, exemplo_en?, exemplo_pt?, origem, 
              ease, intervalo_dias, proxima_revisao, acertos, erros, estado (novo|aprendendo|fixado|dificil) }
Tentativa   { id, cartao_id|frase_id, tipo (construir|interagir|conversar|revisao), transcricao, correta, nota, feedback, criado_em }
Sessao      { id, data, minutos, itens_feitos } → sequência de dias
```

## 7. Lógica principal

### 7.1 Revisão espaçada
Algoritmo simples, no estilo SM-2:
- **Errei** → `intervalo = 1 dia`, `estado = dificil`, `erros++`
- **Difícil** → `intervalo = max(3, intervalo × 1.2)`
- **Lembrei** → `intervalo = 7` na primeira vez, depois `intervalo × 2.5`
- Com 3 acertos seguidos e intervalo ≥ 21 dias → `estado = fixado`.
- Fila do dia: vencidos primeiro, depois difíceis, depois até 10 novos. Teto padrão de 20 cartões.

### 7.2 Treino de hoje (montagem automática)
1. **Revisar**: cartões vencidos (≈5 min).
2. **Aula**: o próximo tema ainda não estudado da aula mais recente.
3. **Construir**: 5 frases do tema ou do bloco atual.
4. **Conversar**: o próximo diálogo do bloco atual.

### 7.3 Fala → correção
- **Captura:** Web Speech API (`lang = "en-GB"`) no MVP. Depois, gravar o áudio e transcrever no servidor (Whisper ou equivalente) para mais precisão.
- **Avaliação:** enviar `{frase_pt, alvo_en, transcricao}` para a API da Anthropic (Claude). A resposta deve ser um JSON:
  ```json
  {"correta": false, "nota": 7, "forma_certa": "I've got to sort something out with Vanusa later.",
   "destaques": ["to", "out"], "porque": "Depois de have got vem to + verbo; o out fecha o sort out.",
   "aceitavel_tambem": ["I have to sort something out with Vanusa later."]}
  ```
  O prompt do sistema: professor de inglês britânico para um brasileiro iniciante; corrigir com honestidade; explicar em PT em 1 linha; aceitar variações naturais em en-GB; desconfiar de erros que podem ser da transcrição (ex.: "dream" × "gym") e avisar quando for o caso.
- **Áudio das frases (TTS):** voz britânica (en-GB), velocidade normal e "Devagar" (0.75×).

### 7.4 Adicionar aula (importação com IA)
- Upload de PDF, imagem ou print → enviar para a API da Anthropic com visão/PDF → resposta **exatamente no formato** de `seed/aula_2026-12-04_diogo.json`.
- Regras do prompt de importação:
  - corrigir erros do rascunho e marcar o original (ex.: "I have gota meeting" → "I've got a meeting"; "I said to you" → "I told you"; "daughter = dutcha" → "dóta");
  - usar o inglês britânico;
  - gerar a pronúncia aproximada para brasileiros;
  - criar 1 exercício "complete com a sua vida" por tema quando fizer sentido.
- Mostrar uma **prévia editável** antes de salvar. Ao salvar, os cartões são gerados automaticamente.

## 8. Stack sugerida
- **Next.js (App Router) + TypeScript + Tailwind**, como **PWA** mobile-first (instalável no celular).
- **Supabase** (Postgres + Auth + Storage para os arquivos das aulas).
- **API da Anthropic** para correção e importação de aulas (chave só no servidor, nunca no cliente).
- TTS: Web Speech API (en-GB) no MVP; depois, uma voz neural britânica.
- Deploy: Vercel.

## 9. Ordem do MVP
1. Projeto, design tokens, navegação inferior e as 6 telas estáticas iguais ao `design/`.
2. Banco + seeds (blocos, aula 04/12, perfil/vocabulário) + geração de cartões.
3. **Revisão** funcionando (algoritmo da seção 7.1) + TTS.
4. **Construir** com microfone + correção via API.
5. **Conversar** (diálogos dos blocos, trocar papéis, sua vez por voz).
6. **Hoje**: montagem automática do treino + sequência de dias.
7. **Adicionar aula**: upload → IA → prévia → salvar.

## 10. Critérios de aceite
- Abrir o app e concluir o "Treino de hoje" em ~20 min sem ajuda.
- Toda frase mostra EN, PT e pronúncia, e pode ser ouvida em voz britânica.
- Na fala, o feedback mostra o que ele disse, a forma certa com destaque e o porquê.
- Cartão errado volta amanhã; cartão lembrado some por 7 dias ou mais.
- Uma aula nova enviada em PDF ou foto vira temas, frases e cartões, no mesmo formato do seed.
- Funciona bem no celular (390px) e pode ser instalado como PWA.
