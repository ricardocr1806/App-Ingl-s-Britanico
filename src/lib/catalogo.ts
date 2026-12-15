// Catálogo de estudo: todas as palavras e frases do app, classificadas por
// aula, assunto e tipo, em ordem crescente de dificuldade. É a base das telas
// Aulas, Assuntos, Ouvir e Revisar e da trilha entender → repetir → falar.
import type { Aula, DB, Etapa, ItemFala, Tema } from "./tipos";
import { BLOCOS, idCartao, nomeBloco } from "./conteudo";
import { NOTA_APROVADA, numeroAula, rotuloAula } from "./treino";

export interface Assunto {
  id: string;
  nome: string;
  exemplo: string;
}

/** Assuntos em ordem de estudo (do mais básico para o mais avançado). */
export const ASSUNTOS: Assunto[] = [
  { id: "rotina", nome: "Rotina", exemplo: "wake up, get up, usually" },
  { id: "conversacao", nome: "Conversa do dia a dia", exemplo: "Really? I'm all right." },
  { id: "verbos", nome: "Verbos e passado", exemplo: "met, said, asked, used to" },
  { id: "expressoes", nome: "Expressões", exemplo: "have got, sort out, crack on" },
  { id: "futuro", nome: "Futuro", exemplo: "will, going to" },
  { id: "modais", nome: "Modais", exemplo: "can, could, should, would" },
  { id: "modais-perfeitos", nome: "Modais perfeitos", exemplo: "should have, could have, might have" },
  { id: "tempo", nome: "Dias, meses e estações", exemplo: "on Monday, in December" },
  { id: "pronuncia", nome: "Pronúncia", exemplo: "might, late, easy" },
];

export type TipoItem = "palavra" | "frase" | "dialogo";

export const TIPOS: { id: TipoItem; nome: string; plural: string }[] = [
  { id: "palavra", nome: "Palavra", plural: "Palavras" },
  { id: "frase", nome: "Frase", plural: "Frases" },
  { id: "dialogo", nome: "Diálogo", plural: "Diálogos" },
];

export const ETAPAS: { id: Etapa; nome: string; pergunta: string }[] = [
  { id: "entender", nome: "Entender", pergunta: "Leio em inglês e sei o que quer dizer" },
  { id: "repetir", nome: "Repetir", pergunta: "Ouço e repito em inglês, com correção" },
  { id: "falar", nome: "Falar", pergunta: "Vejo em português e falo em inglês, com correção" },
];

export interface ItemEstudo extends ItemFala {
  tipo: TipoItem;
  assunto: string;
  nivel: number; // 1 palavra · 2 frase curta · 3 frase média · 4 frase longa ou diálogo
  aulaId: string; // id da aula, ou "bloco-3"
  temaN?: number;
  ordem: number; // posição da aula na sequência (Aula 1, Aula 2…, LLS, blocos)
  pos: number; // posição dentro da aula
}

export interface Filtro {
  aula?: string;
  tema?: number;
  assunto?: string;
  tipo?: TipoItem;
}

/** Assunto de um tema: o que veio marcado na aula, ou deduzido pelo título. */
export function assuntoDoTema(t: Tema): string {
  if (t.assunto && ASSUNTOS.some((a) => a.id === t.assunto)) return t.assunto;
  const s = `${t.titulo} ${t.insight ?? ""}`.toLowerCase();
  if (/(should|could|would|might|must) have|modais? perfeit|ter \+ partic/.test(s)) return "modais-perfeitos";
  if (/modal|should|could|would|might|\bcan\b|\bmust\b/.test(s)) return "modais";
  if (/\bwill\b|going to|futuro/.test(s)) return "futuro";
  if (/pron[uú]ncia/.test(s)) return "pronuncia";
  if (/rotina|routine|acordar|wake up/.test(s)) return "rotina";
  if (/days|months|seasons|semana|m[eê]s|esta[çc]/.test(s)) return "tempo";
  if (/phrasal|have got|sort out|express/.test(s)) return "expressoes";
  if (/verbo|passado|past|particíp/.test(s)) return "verbos";
  return "conversacao";
}

const ASSUNTO_BLOCO: Record<number, string> = {
  1: "conversacao", 2: "conversacao", 3: "rotina", 4: "rotina", 5: "conversacao",
  6: "conversacao", 7: "conversacao", 8: "conversacao", 9: "verbos", 10: "futuro",
};

function nivelDe(tipo: TipoItem, en: string): number {
  if (tipo === "palavra") return 1;
  if (tipo === "dialogo") return 4;
  const n = en.trim().split(/\s+/).length;
  return n <= 4 ? 2 : n <= 8 ? 3 : 4;
}

/** Ordem das aulas: as do professor por número (Aula 1, Aula 2…), depois LLS. */
export function aulasEmOrdem(aulas: Aula[]): Aula[] {
  return [...aulas].sort((a, b) => {
    const na = numeroAula(aulas, a) ?? 500;
    const nb = numeroAula(aulas, b) ?? 500;
    return na - nb || a.data.localeCompare(b.data);
  });
}

/** Todas as palavras e frases, em ordem crescente (nível, depois aula, depois posição). */
export function catalogo(db: DB): ItemEstudo[] {
  const out: ItemEstudo[] = [];
  aulasEmOrdem(db.aulas).forEach((aula, ordem) => {
    const rotAula = rotuloAula(aula, db.aulas);
    let pos = 0;
    for (const t of aula.temas) {
      const assunto = assuntoDoTema(t);
      const ehDialogo = /^di[aá]logo/i.test(t.titulo);
      const rotulo = `${rotAula.split(" · ")[0]} · ${t.titulo}`;
      for (const v of t.vocab ?? [])
        out.push({ id: idCartao(v.en), en: v.en, pt: v.pt, pron: v.pron, rotulo, tipo: "palavra", assunto, nivel: 1, aulaId: aula.id, temaN: t.n, ordem, pos: pos++ });
      for (const f of t.frases ?? []) {
        const tipo: TipoItem = ehDialogo ? "dialogo" : "frase";
        out.push({ id: idCartao(f.en), en: f.en, pt: f.pt, pron: f.pron, rotulo, tipo, assunto, nivel: nivelDe(tipo, f.en), aulaId: aula.id, temaN: t.n, ordem, pos: pos++ });
      }
    }
  });
  for (const b of BLOCOS) {
    const ordem = 1000 + b.id;
    const assunto = ASSUNTO_BLOCO[b.id] ?? "conversacao";
    const rotulo = `${nomeBloco(b.id)} · ${b.titulo}`;
    let pos = 0;
    for (const f of b.construir)
      out.push({ id: idCartao(f.en), en: f.en, pt: f.pt, rotulo, tipo: "frase", assunto, nivel: nivelDe("frase", f.en), aulaId: `bloco-${b.id}`, ordem, pos: pos++ });
    for (const d of b.conversar)
      for (const fa of d.falas)
        if (fa.pt) out.push({ id: idCartao(fa.en), en: fa.en, pt: fa.pt, rotulo: `${rotulo} · ${d.titulo}`, tipo: "dialogo", assunto, nivel: 4, aulaId: `bloco-${b.id}`, ordem, pos: pos++ });
  }
  return out;
}

/** Itens do filtro, sem repetir a mesma frase, em ordem crescente. */
export function filtrar(itens: ItemEstudo[], f: Filtro): ItemEstudo[] {
  const vistos = new Set<string>();
  return itens
    .filter(
      (it) =>
        (!f.aula || it.aulaId === f.aula) &&
        (f.tema === undefined || it.temaN === f.tema) &&
        (!f.assunto || it.assunto === f.assunto) &&
        (!f.tipo || it.tipo === f.tipo),
    )
    .sort((a, b) => a.nivel - b.nivel || a.ordem - b.ordem || a.pos - b.pos)
    .filter((it) => (vistos.has(it.id) ? false : (vistos.add(it.id), true)));
}

export function nota(db: DB, id: string, etapa: Etapa): number | undefined {
  return db.progresso.dominio?.[id]?.[etapa];
}

export function dominado(db: DB, id: string, etapa: Etapa): boolean {
  return (nota(db, id, etapa) ?? 0) >= NOTA_APROVADA;
}

export interface ProgressoTrilha {
  total: number;
  entender: number;
  repetir: number;
  falar: number;
}

export function progressoTrilha(db: DB, itens: ItemEstudo[]): ProgressoTrilha {
  const p: ProgressoTrilha = { total: itens.length, entender: 0, repetir: 0, falar: 0 };
  for (const it of itens) for (const e of ETAPAS) if (dominado(db, it.id, e.id)) p[e.id]++;
  return p;
}

/** Fração concluída da trilha (as três etapas contam igual). */
export function fracaoTrilha(p: ProgressoTrilha): number {
  return p.total ? (p.entender + p.repetir + p.falar) / (3 * p.total) : 0;
}

export const TAMANHO_SESSAO = 10;

/**
 * Próxima sessão da trilha, em ordem crescente.
 * Automática: pega o próximo lote de 10 que ainda não sabe falar e faz esse lote
 * passar pelas etapas na ordem (entender → repetir → falar). Com etapa escolhida:
 * os 10 primeiros que ainda não domina nessa etapa.
 * Quando tudo está dominado, treina de novo os de nota mais baixa.
 */
export function proximaSessao(db: DB, itens: ItemEstudo[], etapa: Etapa | "auto" = "auto", n = TAMANHO_SESSAO): { etapa: Etapa; itens: ItemEstudo[]; revisao: boolean } {
  if (etapa !== "auto") {
    const pend = itens.filter((it) => !dominado(db, it.id, etapa));
    if (pend.length) return { etapa, itens: pend.slice(0, n), revisao: false };
    return { etapa, itens: maisFracos(db, itens, etapa, n), revisao: true };
  }
  const lote = itens.filter((it) => !dominado(db, it.id, "falar")).slice(0, n);
  if (!lote.length) return { etapa: "falar", itens: maisFracos(db, itens, "falar", n), revisao: true };
  for (const e of ETAPAS) {
    const pend = lote.filter((it) => !dominado(db, it.id, e.id));
    if (pend.length) return { etapa: e.id, itens: pend, revisao: false };
  }
  return { etapa: "falar", itens: lote, revisao: false };
}

function maisFracos(db: DB, itens: ItemEstudo[], etapa: Etapa, n: number): ItemEstudo[] {
  return [...itens].sort((a, b) => (nota(db, a.id, etapa) ?? 0) - (nota(db, b.id, etapa) ?? 0) || a.nivel - b.nivel).slice(0, n);
}

// --- Filtro na URL --------------------------------------------------------------

export function filtroDeParams(p: URLSearchParams): Filtro {
  const tipo = p.get("tipo");
  const tema = p.get("tema");
  return {
    aula: p.get("aula") || undefined,
    tema: tema !== null && tema !== "" && !Number.isNaN(Number(tema)) ? Number(tema) : undefined,
    assunto: p.get("assunto") || undefined,
    tipo: TIPOS.some((t) => t.id === tipo) ? (tipo as TipoItem) : undefined,
  };
}

export function paramsDeFiltro(f: Filtro, extra: Record<string, string | number | undefined> = {}): string {
  const p = new URLSearchParams();
  if (f.aula) p.set("aula", f.aula);
  if (f.tema !== undefined) p.set("tema", String(f.tema));
  if (f.assunto) p.set("assunto", f.assunto);
  if (f.tipo) p.set("tipo", f.tipo);
  for (const [k, v] of Object.entries(extra)) if (v !== undefined && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}

export function nomeAssunto(id?: string): string {
  return ASSUNTOS.find((a) => a.id === id)?.nome ?? "Todos os assuntos";
}

export function nomeTipo(t?: TipoItem): string {
  return TIPOS.find((x) => x.id === t)?.plural ?? "Palavras, frases e diálogos";
}

/** "Aula 2 · Parte 4 · Frases", "Modais · Frases", "Todos os assuntos". */
export function descreverFiltro(db: DB, f: Filtro): string {
  const partes: string[] = [];
  if (f.aula) {
    const bloco = f.aula.match(/^bloco-(\d+)$/);
    const aula = db.aulas.find((a) => a.id === f.aula);
    partes.push(bloco ? nomeBloco(Number(bloco[1])) : aula ? rotuloAula(aula, db.aulas).split(" · ")[0] : "Aula");
    if (f.tema !== undefined) partes.push(`Parte ${f.tema}`);
  }
  if (f.assunto) partes.push(nomeAssunto(f.assunto));
  if (f.tipo) partes.push(nomeTipo(f.tipo));
  return partes.length ? partes.join(" · ") : "Tudo";
}
