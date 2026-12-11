// Normalização de frases em inglês e avaliação local (sem IA).
import type { Avaliacao } from "./tipos";

const NUMEROS: Record<string, string> = {
  "0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five",
  "6": "six", "7": "seven", "8": "eight", "9": "nine", "10": "ten", "11": "eleven",
  "12": "twelve", "13": "thirteen", "14": "fourteen", "15": "fifteen", "16": "sixteen",
  "17": "seventeen", "18": "eighteen", "19": "nineteen", "20": "twenty", "30": "thirty",
  "33": "thirty three", "45": "forty five",
};

const CONTRACOES: [RegExp, string][] = [
  [/\bwon't\b/g, "will not"],
  [/\bcan't\b/g, "can not"],
  [/\bcannot\b/g, "can not"],
  [/\bshan't\b/g, "shall not"],
  [/n't\b/g, " not"],
  [/'m\b/g, " am"],
  [/'re\b/g, " are"],
  [/'ve\b/g, " have"],
  [/'ll\b/g, " will"],
  [/'d\b/g, " would"],
];

/** Texto comparável: minúsculas, sem pontuação, contrações expandidas, números por extenso. */
export function normalizar(s: string): string {
  let t = s
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[’‘`´]/g, "'")
    .replace(/…/g, " ");
  for (const [re, sub] of CONTRACOES) t = t.replace(re, sub);
  t = t
    .replace(/\balright\b/g, "all right")
    .replace(/\bokay\b/g, "ok")
    .replace(/\bo\.k\.?/g, "ok")
    .replace(/\b(\d+)\b/g, (m) => NUMEROS[m] ?? m)
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/'/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return t;
}

export function palavras(s: string): string[] {
  const n = normalizar(s);
  return n ? n.split(" ") : [];
}

/** Maior subsequência comum entre duas listas de palavras. */
function lcs(a: string[], b: string[]): { tamanho: number; usadosB: boolean[] } {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const usadosB = new Array(n).fill(false);
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      usadosB[j] = true;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return { tamanho: dp[0][0], usadosB };
}

export function iguais(a: string, b: string): boolean {
  return normalizar(a) === normalizar(b);
}

/**
 * Avaliação local, usada quando a IA não está disponível e como atalho
 * quando a frase falada é idêntica ao alvo. Nunca aprova uma frase diferente.
 */
export function avaliarLocal(alvo: string, transcricao: string, aceitaveis: string[] = []): Avaliacao {
  const candidatos = [alvo, ...aceitaveis];
  if (candidatos.some((c) => iguais(c, transcricao))) {
    return {
      correta: true,
      nota: 10,
      forma_certa: alvo,
      destaques: [],
      porque: "Perfeito. Frase igual à forma certa.",
      aceitavel_tambem: aceitaveis,
      fonte: "local",
    };
  }
  const alvoPal = palavras(alvo);
  const ditas = palavras(transcricao);
  const { tamanho, usadosB } = lcs(ditas, alvoPal);
  const faltando = alvoPal.filter((_, i) => !usadosB[i]);
  const extras = Math.max(0, ditas.length - tamanho);
  const precisao = alvoPal.length ? tamanho / alvoPal.length : 0;
  const penalidade = alvoPal.length ? extras / alvoPal.length : 0;
  // Frase diferente do alvo nunca passa de 7 na correção offline.
  const nota = Math.max(0, Math.min(7, Math.round((precisao - penalidade * 0.5) * 10)));

  // Destaques: palavras da forma certa que não apareceram (na grafia original).
  const tokens = alvo.split(/\s+/);
  const destaques: string[] = [];
  let k = 0;
  for (const tok of tokens) {
    const n = palavras(tok);
    for (const p of n) {
      if (k < usadosB.length && !usadosB[k]) destaques.push(tok.replace(/[.,!?;:…]+$/, ""));
      if (p) k++;
    }
  }

  let porque: string;
  if (!ditas.length) porque = "Não ouvi nada. Tente de novo, falando a frase inteira.";
  else if (faltando.length && extras === 0)
    porque = `Faltou: ${faltando.slice(0, 4).join(", ")}.`;
  else if (faltando.length)
    porque = `Faltou: ${faltando.slice(0, 4).join(", ")}. Há palavras a mais ou trocadas.`;
  else porque = "Há palavras a mais ou fora de ordem.";

  return {
    correta: false,
    nota,
    forma_certa: alvo,
    destaques: Array.from(new Set(destaques)),
    porque: `${porque} (correção offline, sem IA)`,
    aceitavel_tambem: aceitaveis,
    fonte: "local",
  };
}

/** Quebra a forma certa em partes, marcando os destaques. */
export function partesDestacadas(frase: string, destaques: string[]): { texto: string; destaque: boolean }[] {
  if (!destaques.length) return [{ texto: frase, destaque: false }];
  const alvos = destaques.map((d) => normalizar(d)).filter(Boolean);
  // Primeiro tenta destacar expressões de várias palavras; depois palavras soltas.
  const tokens = frase.split(/(\s+)/);
  const marcados = new Array(tokens.length).fill(false);
  const indicesPalavras = tokens.map((t, i) => (t.trim() ? i : -1)).filter((i) => i >= 0);
  // Janela de tokens cuja forma normalizada é igual ao destaque (ex.: "I’m" = "i am").
  for (const alvo of alvos) {
    achou: for (let s = 0; s < indicesPalavras.length; s++) {
      for (let e = s; e < indicesPalavras.length; e++) {
        const janela = indicesPalavras.slice(s, e + 1);
        const texto = normalizar(janela.map((i) => tokens[i]).join(" "));
        if (texto === alvo) {
          janela.forEach((i) => (marcados[i] = true));
          break achou;
        }
        if (texto.length >= alvo.length) break;
      }
    }
  }
  const partes: { texto: string; destaque: boolean }[] = [];
  tokens.forEach((t, i) => {
    // Espaços nunca ficam destacados; destaques vizinhos se juntam ("sort … out" fica separado).
    const d = marcados[i] && t.trim() !== "";
    const ultimo = partes[partes.length - 1];
    if (ultimo && ultimo.destaque === d) ultimo.texto += t;
    else partes.push({ texto: t, destaque: d });
  });
  return partes;
}

export function slug(s: string): string {
  return normalizar(s).replace(/\s+/g, "-").slice(0, 60);
}

// --- Significado em português (Construir: EN → PT) ----------------------------------

const VAZIAS_PT = new Set(
  ("o a os as um uma uns umas de do da dos das em no na nos nas num numa que e ou " +
    "eu tu ele ela nos voces eles elas me te se lhe lhes mim ti por pelo pela para pra pro com ao aos " +
    "isso isto aquilo esse essa este esta meu minha seu sua teu tua ja entao mas so muito bem tipo ne")
    .split(" "),
);

/** Palavras de conteúdo de um texto em português, sem acento e sem pontuação. */
export function palavrasPt(s: string): string[] {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((p) => p && !VAZIAS_PT.has(p));
}

/** Raiz curta, para aceitar variações como "conheci"/"conhecer" e "chave"/"chaves". */
function raiz(p: string): string {
  return p.length > 5 ? p.slice(0, 5) : p.replace(/s$/, "");
}

/**
 * Confere se a resposta em português traduz a frase. Tradução varia muito,
 * então é tolerante: conta as palavras de conteúdo do significado esperado
 * que aparecem na resposta. Alternativas separadas por "/" ou ";" valem.
 */
export function conferirSignificado(esperado: string, resposta: string): { nota: number; correta: boolean } {
  const ditas = new Set(palavrasPt(resposta).map(raiz));
  if (!ditas.size) return { nota: 0, correta: false };
  const opcoes = esperado.split(/\s*[\/;]\s*/).filter(Boolean);
  let melhor = 0;
  for (const op of [esperado, ...opcoes]) {
    const alvo = Array.from(new Set(palavrasPt(op).map(raiz)));
    if (!alvo.length) continue;
    const achou = alvo.filter((p) => ditas.has(p)).length;
    melhor = Math.max(melhor, achou / alvo.length);
  }
  const nota = Math.round(melhor * 10);
  return { nota, correta: melhor >= 0.6 };
}
