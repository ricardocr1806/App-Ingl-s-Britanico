import "server-only";
// Chamadas à API da Anthropic. A chave fica só no servidor (ANTHROPIC_API_KEY).
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AulaImportada, RespostaAvaliacao, type PedidoAvaliacao } from "./schemas";

export const MODELO = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

export function iaConfigurada(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

let cliente: Anthropic | null = null;
function anthropic(): Anthropic {
  cliente ??= new Anthropic();
  return cliente;
}

// Se o modelo recusar por engano, a API tenta de novo num modelo de reserva.
const FALLBACK = {
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default" as const,
};

// --- Correção da fala --------------------------------------------------------

const SISTEMA_AVALIACAO = `You are a British English teacher correcting a Brazilian adult learner (Ricardo, basic level) who is speaking sentences out loud. His speech was transcribed by the browser's speech recogniser, so punctuation and capitals are missing and some words may be mis-heard.

His mentoring (teacher Diogo, CIC method) uses characters from his life: Carol (wife), Carlos and Laura (business partners), Vanusa and Beto (partners). Treat these names as correct even when spelled oddly by the transcriber.

Rules:
- Compare what he said with the target sentence and the meaning of the Portuguese sentence. Judge the English he produced, not the transcriber's punctuation or capitalisation.
- Be honest. Never mark a sentence with a grammar error, a missing word or a wrong word as correct.
- Accept natural British English variations with the same meaning (contractions or full forms, "I have got" / "I've got", "a few things" / "some things" when the meaning holds). When you accept a variation, set correta=true and list the target in aceitavel_tambem if it differs from what he said.
- Prefer British usage: favourite, colour, at the weekend, ring (phone), shop, trousers, autumn. If he used an American form that is still correct English, accept it but mention the British form in porque.
- Be suspicious of errors that might come from the transcription rather than from him (e.g. "dream" for "gym", "four" for "for", "there" for "their", names). If an error is probably the transcriber's, do not penalise it heavily and explain this in aviso_transcricao (in Portuguese). Otherwise aviso_transcricao is an empty string. Use the alternative transcriptions provided, if any, to help decide.
- forma_certa: the correct sentence closest to what he tried to say (usually the target sentence), with normal punctuation and British spelling.
- destaques: the exact words or short phrases of forma_certa that he got wrong or left out (copied exactly as they appear in forma_certa). Empty if correct.
- porque: ONE short line in Brazilian Portuguese explaining the main correction, simple and friendly (e.g. "Depois de have got vem to + verbo; o out fecha o sort out."). If correct, a short compliment or a tip.
- nota: an integer from 0 to 10. 10 = perfect; 8–9 = correct with tiny slips; 5–7 = understandable but with a grammar error; 1–4 = many errors or incomplete; 0 = nothing related.
- aceitavel_tambem: other natural British ways to say the same sentence (max 2).`;

export async function avaliarFala(p: PedidoAvaliacao) {
  const partes = [
    `Portuguese sentence (what he wants to say): ${p.frase_pt}`,
    `Target sentence (en-GB): ${p.alvo_en}`,
  ];
  if (p.pergunta_en) partes.push(`He is answering this question: ${p.pergunta_en}. Any natural, correct answer with the same meaning as the Portuguese sentence is acceptable.`);
  partes.push(`What the transcriber heard: ${p.transcricao}`);
  if (p.alternativas?.length) partes.push(`Alternative transcriptions: ${p.alternativas.join(" | ")}`);

  const resposta = await anthropic().beta.messages.parse({
    model: MODELO,
    max_tokens: 4000,
    ...FALLBACK,
    output_config: { effort: "low", format: betaZodOutputFormat(RespostaAvaliacao) },
    system: SISTEMA_AVALIACAO,
    messages: [{ role: "user", content: partes.join("\n") }],
  });
  if (resposta.stop_reason === "refusal") throw new Error("recusa");
  const out = resposta.parsed_output;
  if (!out) throw new Error("Resposta da IA sem JSON válido.");
  return { ...out, nota: Math.max(0, Math.min(10, Math.round(out.nota))) };
}

// --- Importação de aula -------------------------------------------------------

const SISTEMA_IMPORTACAO = `You turn a Brazilian student's draft notes from a British English lesson (a PDF, a photo or a screenshot, often handwritten or typed quickly during class) into a structured lesson for a study app. The student is Ricardo, a basic-level Brazilian adult. His teacher is usually Diogo. Characters from his life appear in examples: Carol (wife), Carlos and Laura (business partners), Vanusa and Beto (partners).

Return the lesson split into topics ("temas"), in the order they appear in the notes. For each topic:
- n: 1, 2, 3…
- titulo: a short title in Portuguese (e.g. "Have got (ter)", "Sort out (phrasal verb separável)").
- insight: the key idea of the topic in 1–2 short sentences in Portuguese, mixing in the English terms (e.g. "I have got = I've got = eu tenho. have got + to + verbo = ter que.").
- vocab: key words/expressions with Portuguese meaning and an approximate pronunciation for Brazilians (e.g. "later" → "lêita", "daughter" → "dóta", "might" → "máit"). Use "" for pron when it adds nothing.
- frases: every example sentence in the notes, corrected, in British English, with Portuguese translation and approximate pronunciation for Brazilians (e.g. "I've got to sort something out with Vanusa later." → "aiv gót tchu sórt sâmthin áut uidh Vanusa lêita").
- completar: when it makes sense, ONE "complete with your own life" exercise: modelo in English with ___ (e.g. "I need to sort out ___."), modelo_pt in Portuguese with ___ (e.g. "Preciso resolver ___."), and 4 short options from Ricardo's daily life (en + pt). Otherwise null.
- pratica: practice prompts in Portuguese if the notes have them (e.g. "Coisas que eu posso resolver (can)"); otherwise an empty list.
- correcoes: every mistake you fixed from the draft: original (as written in the notes), corrigido, and porque (one short line in Portuguese). Examples: "I have gota meeting" → "I've got a meeting"; "I said to you" → "I told you" (tell é mais natural); "daughter = dutcha" → pronúncia "dóta". Empty list if nothing was fixed.

Rules:
- Always use British English spelling and vocabulary (favourite, colour, at the weekend, ring, shop, trousers, autumn).
- Fix spelling, grammar and pronunciation mistakes in the draft; never keep an error in the final sentences.
- Do not invent topics that are not in the notes. You may add up to 2 extra example sentences in a topic when the notes have none, using his real life (gym in the morning, work, Carol, Vanusa…).
- titulo of the lesson: short, in Portuguese mixed with the English terms (e.g. "Sort out, have got e modais").
- data: the lesson date in YYYY-MM-DD if it appears in the notes, otherwise the date given by the user.
- professor: the teacher's name if it appears, otherwise the name given by the user.`;

export type ArquivoAula = { tipo: "pdf" | "imagem"; mime: string; base64: string; nome: string };

export async function importarAula(arquivos: ArquivoAula[], dicas: { professor: string; data: string }) {
  type Bloco =
    | { type: "document"; source: { type: "base64"; media_type: "application/pdf"; data: string } }
    | { type: "image"; source: { type: "base64"; media_type: "image/jpeg" | "image/png" | "image/gif" | "image/webp"; data: string } }
    | { type: "text"; text: string };
  const conteudo: Bloco[] = arquivos.map((a) =>
    a.tipo === "pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: a.base64 } }
      : { type: "image", source: { type: "base64", media_type: a.mime as "image/jpeg", data: a.base64 } },
  );
  conteudo.push({
    type: "text",
    text: `These are my notes from today's lesson (${arquivos.length} file(s)). Teacher: ${dicas.professor}. Date: ${dicas.data}. Turn them into the lesson structure.`,
  });

  const resposta = await anthropic().beta.messages.parse({
    model: MODELO,
    max_tokens: 16000,
    ...FALLBACK,
    output_config: { effort: "medium", format: betaZodOutputFormat(AulaImportada) },
    system: SISTEMA_IMPORTACAO,
    messages: [{ role: "user", content: conteudo }],
  });
  if (resposta.stop_reason === "refusal") throw new Error("recusa");
  if (resposta.stop_reason === "max_tokens") throw new Error("A aula é longa demais para uma vez. Envie em partes.");
  const out = resposta.parsed_output;
  if (!out) throw new Error("Resposta da IA sem JSON válido.");
  return out;
}
