// Montagem do "Treino de hoje" (seção 7.2), progresso CIC e sequência de dias.
import type { Aula, Bloco, Cartao, DB, ItemFala, Tema } from "./tipos";
import { BLOCOS, cartoesDaAula, idCartao, nomeBloco } from "./conteudo";
import { dataCurta, diaDoAno, somarDias } from "./datas";
import { filaDoDia } from "./srs";

export const NOTA_APROVADA = 8;

export function chaveTema(aulaId: string, n: number): string {
  return `${aulaId}#${n}`;
}

export function idDialogo(blocoId: number, i: number): string {
  return `b${blocoId}-d${i}`;
}

/** Aulas em ordem: a mais recente primeiro. */
export function aulasOrdenadas(db: DB): Aula[] {
  return [...db.aulas].sort((a, b) => b.data.localeCompare(a.data) || (b.criada_em ?? "").localeCompare(a.criada_em ?? ""));
}

export function aulaMaisRecente(db: DB): Aula | undefined {
  return aulasOrdenadas(db).filter((a) => a.origem !== "lls")[0] ?? aulasOrdenadas(db)[0];
}

/** Número da aula com professor (não LLS), em ordem de data: a primeira é a Aula 1. */
export function numeroAula(aulas: Aula[], a: Aula): number | undefined {
  if (a.origem === "lls") return undefined;
  const ordem = aulas
    .filter((x) => x.origem !== "lls")
    .sort((x, y) => x.data.localeCompare(y.data) || (x.criada_em ?? "").localeCompare(y.criada_em ?? ""));
  const i = ordem.findIndex((x) => x.id === a.id);
  return i >= 0 ? i + 1 : undefined;
}

/** "Aula 2 · 08/12" (com a lista de aulas) ou "Diogo · 08/12"; LLS: "LLS · título". */
export function rotuloAula(a: Aula, aulas?: Aula[]): string {
  if (a.origem === "lls") return `LLS · ${a.titulo}`;
  const n = aulas ? numeroAula(aulas, a) : undefined;
  return n ? `Aula ${n} · ${dataCurta(a.data)}` : `${a.professor} · ${dataCurta(a.data)}`;
}

/** Ids dos cartões que vêm de uma aula (vocabulário e frases). */
export function idsCartoesDaAula(aula: Aula): Set<string> {
  return new Set(cartoesDaAula(aula).map((c) => idCartao(c.verso_en)));
}

/**
 * Revisão de uma aula só: primeiro o que venceu e os difíceis, depois os
 * novos e os menos firmes. Teto de 20 por rodada.
 */
export function filaDaAula(cartoes: Cartao[], aula: Aula, dia: string): Cartao[] {
  return filaDeIds(cartoes, idsCartoesDaAula(aula), dia);
}

/** Revisão de um conjunto (aula, assunto, tipo): vencidos e difíceis primeiro, depois novos. Teto de 20. */
export function filaDeIds(cartoes: Cartao[], ids: Set<string>, dia: string): Cartao[] {
  const daAula = cartoes.filter((c) => ids.has(c.id));
  const peso = (c: Cartao) =>
    c.estado === "dificil" ? 0 : c.estado !== "novo" && c.proxima_revisao <= dia ? 1 : c.estado === "novo" ? 2 : c.estado === "aprendendo" ? 3 : 4;
  return [...daAula]
    .sort((a, b) => peso(a) - peso(b) || a.proxima_revisao.localeCompare(b.proxima_revisao) || a.ordem - b.ordem)
    .slice(0, 20);
}

/** Próximo tema ainda não estudado da aula mais recente. */
export function proximoTema(db: DB): { aula: Aula; tema: Tema } | undefined {
  const aula = aulaMaisRecente(db);
  if (!aula) return undefined;
  const tema = aula.temas.find((t) => !db.progresso.temasEstudados.includes(chaveTema(aula.id, t.n)));
  return tema ? { aula, tema } : undefined;
}

// --- Itens de fala ------------------------------------------------------------

export function itensDoTema(aula: Aula, tema: Tema): ItemFala[] {
  const rot = `${aula.origem === "lls" ? "LLS" : "Aula " + dataCurta(aula.data)} · ${tema.titulo}`;
  const frases: ItemFala[] = (tema.frases ?? []).map((f, i) => ({
    id: `${aula.id}-t${tema.n}-f${i}`,
    pt: f.pt,
    en: f.en,
    pron: f.pron,
    rotulo: rot,
  }));
  if (frases.length >= 2) return frases;
  const vocab: ItemFala[] = (tema.vocab ?? []).map((v, i) => ({
    id: `${aula.id}-t${tema.n}-v${i}`,
    pt: v.pt,
    en: v.en,
    pron: v.pron,
    rotulo: rot,
  }));
  return [...frases, ...vocab];
}

export function itensConstruirBloco(b: Bloco): ItemFala[] {
  return b.construir.map((f, i) => ({ id: `b${b.id}-c${i}`, pt: f.pt, en: f.en, rotulo: nomeBloco(b.id) + " · " + b.titulo }));
}

export function itensInteragirBloco(b: Bloco): ItemFala[] {
  return b.interagir.map((q, i) => ({
    id: `b${b.id}-i${i}`,
    pt: q.resposta_pt,
    en: q.resposta_en,
    pergunta_en: q.pergunta_en,
    pergunta_pt: q.pergunta_pt,
    rotulo: nomeBloco(b.id) + " · " + b.titulo,
  }));
}

// --- Progresso CIC por bloco -------------------------------------------------

export interface ProgressoBloco {
  bloco: Bloco;
  construir: number;
  interagir: number;
  conversar: number;
  completo: boolean;
}

export function progressoBloco(db: DB, b: Bloco): ProgressoBloco {
  const p = db.progresso;
  const construir = b.construir.filter((_, i) => p.construirFeitas.includes(`b${b.id}-c${i}`)).length;
  const interagir = b.interagir.filter((_, i) => p.interagirFeitas.includes(`b${b.id}-i${i}`)).length;
  const conversar = b.conversar.filter((_, i) => p.dialogosFeitos.includes(idDialogo(b.id, i))).length;
  return {
    bloco: b,
    construir,
    interagir,
    conversar,
    completo: construir === b.construir.length && interagir === b.interagir.length && conversar === b.conversar.length,
  };
}

export function blocoAtual(db: DB): Bloco {
  return BLOCOS.find((b) => !progressoBloco(db, b).completo) ?? BLOCOS[BLOCOS.length - 1];
}

export function proximoDialogo(db: DB, b: Bloco = blocoAtual(db)): { bloco: Bloco; indice: number } {
  const i = b.conversar.findIndex((_, k) => !db.progresso.dialogosFeitos.includes(idDialogo(b.id, k)));
  return { bloco: b, indice: i >= 0 ? i : 0 };
}

/** Tema do dia: o que ele estudou hoje ou, se ainda não estudou, o próximo da aula. */
export function temaDoDia(db: DB, dia: string): { aula: Aula; tema: Tema } | undefined {
  const k = db.dias[dia]?.tema;
  if (k) {
    const [aulaId, n] = k.split("#");
    const aula = db.aulas.find((a) => a.id === aulaId);
    const tema = aula?.temas.find((t) => t.n === Number(n));
    if (aula && tema) return { aula, tema };
  }
  return proximoTema(db);
}

/** 5 frases para o Construir de hoje: do tema do dia, completando com o bloco atual. */
export function itensConstruirHoje(db: DB, dia: string): ItemFala[] {
  const out: ItemFala[] = [];
  const pt = temaDoDia(db, dia) ?? ultimoTemaEstudado(db);
  if (pt) out.push(...itensDoTema(pt.aula, pt.tema).slice(0, 5));
  const b = blocoAtual(db);
  const pendentes = itensConstruirBloco(b).filter((it) => !db.progresso.construirFeitas.includes(it.id));
  const resto = pendentes.length ? pendentes : itensConstruirBloco(b);
  for (const it of resto) {
    if (out.length >= 5) break;
    out.push(it);
  }
  return out.slice(0, 5);
}

function ultimoTemaEstudado(db: DB): { aula: Aula; tema: Tema } | undefined {
  const aula = aulaMaisRecente(db);
  if (!aula) return undefined;
  const estudados = aula.temas.filter((t) => db.progresso.temasEstudados.includes(chaveTema(aula.id, t.n)));
  const t = estudados[estudados.length - 1];
  return t ? { aula, tema: t } : undefined;
}

// --- Hoje --------------------------------------------------------------------

export function sequenciaDias(db: DB, dia: string): number {
  const ativo = (d: string) => (db.dias[d]?.itens ?? 0) > 0;
  let cursor = ativo(dia) ? dia : somarDias(dia, -1);
  let n = 0;
  while (ativo(cursor)) {
    n++;
    cursor = somarDias(cursor, -1);
  }
  return n;
}

export interface PassoTreino {
  chave: "revisar" | "aula" | "construir" | "conversar";
  titulo: string;
  detalhe: string;
  href: string;
  feito: boolean;
}

export function treinoDeHoje(db: DB, dia: string): PassoTreino[] {
  const d = db.dias[dia] ?? { itens: 0, segundos: 0 };
  const fila = filaDoDia(db.cartoes, dia);
  const amostra = fila.slice(0, 3).map((c) => c.verso_en.split(" ").length <= 3 ? c.verso_en : c.verso_en.split(" ").slice(0, 3).join(" ") + "…");
  const pt = temaDoDia(db, dia);
  const dlg = proximoDialogo(db);
  const dialogo = dlg.bloco.conversar[dlg.indice];
  const parceiro = dialogo?.falas.find((f) => f.quem !== "Ricardo")?.quem ?? "";

  return [
    {
      chave: "revisar",
      titulo: "Revisar",
      detalhe: fila.length
        ? `${fila.length} ${fila.length === 1 ? "cartão" : "cartões"} · ${amostra.join(", ")}${fila.length > 3 ? "…" : ""}`
        : "Nada para revisar agora",
      href: "/revisar?hoje=1",
      feito: !!d.revisar || fila.length === 0,
    },
    {
      chave: "aula",
      titulo: pt ? `Aula ${pt.aula.origem === "lls" ? "LLS" : "do " + pt.aula.professor}` : "Aula",
      detalhe: pt ? `${dataCurta(pt.aula.data)} · ${pt.tema.titulo}` : "Todos os temas estudados",
      href: pt ? `/aula?id=${encodeURIComponent(pt.aula.id)}&tema=${pt.tema.n}&hoje=1` : "/aulas",
      feito: !!d.aula || !pt,
    },
    (() => {
      // Praticar: a trilha crescente (entender → repetir → falar) da aula mais recente.
      const aula = aulaMaisRecente(db);
      const nome = aula ? rotuloAula(aula, db.aulas).split(" · ")[0] : "";
      return {
        chave: "construir" as const,
        titulo: "Praticar com correção",
        detalhe: aula ? `${nome} · entender, repetir e falar` : "Entender, repetir e falar",
        href: aula ? `/praticar?aula=${encodeURIComponent(aula.id)}&hoje=1` : "/construir?hoje=1",
        feito: !!d.construir,
      };
    })(),
    {
      chave: "conversar",
      titulo: "Conversar",
      detalhe: parceiro ? `Diálogo com ${parceiro} · ${nomeBloco(dlg.bloco.id)}` : nomeBloco(dlg.bloco.id),
      href: `/conversar?bloco=${dlg.bloco.id}&d=${dlg.indice}&hoje=1`,
      feito: !!d.conversar,
    },
  ];
}

// --- Expressão do dia ----------------------------------------------------------

export interface Expressao {
  en: string;
  pron?: string;
  frase_en: string;
  frase_pt: string;
  frase_pron?: string;
}

export function expressaoDoDia(db: DB, agora: Date = new Date()): Expressao {
  const candidatos: Expressao[] = [];
  for (const a of aulasOrdenadas(db)) {
    for (const t of a.temas) {
      for (const v of t.vocab ?? []) {
        const f = (t.frases ?? []).find((fr) => fr.en.toLowerCase().includes(v.en.toLowerCase()));
        if (f && v.en.includes(" ")) candidatos.push({ en: v.en, pron: v.pron, frase_en: f.en, frase_pt: f.pt, frase_pron: f.pron });
      }
      // Phrasal verbs e expressões citadas no título do tema.
      const m = t.insight.match(/^(?:to )?([a-z]+ [a-z]+) =/i);
      if (m) {
        const f = (t.frases ?? []).find((fr) => fr.en.toLowerCase().includes(m[1].toLowerCase()));
        if (f) candidatos.push({ en: m[1], frase_en: f.en, frase_pt: f.pt, frase_pron: f.pron });
      }
    }
  }
  // Sempre há ao menos a frase dos blocos.
  if (!candidatos.length) {
    const b = BLOCOS[0];
    candidatos.push({ en: b.construir[8].en, frase_en: b.construir[8].en, frase_pt: b.construir[8].pt });
  }
  const unicos = Array.from(new Map(candidatos.map((c) => [c.en.toLowerCase(), c])).values());
  return unicos[diaDoAno(agora) % unicos.length];
}
