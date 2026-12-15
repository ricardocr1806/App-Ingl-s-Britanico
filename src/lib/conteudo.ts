// Conteúdo fixo da mentoria (seeds) e geração de cartões.
import blocosJson from "../../seed/mentoria_blocos.json";
import aulaDiogoJson from "../../seed/aula_2026-12-04_diogo.json";
import aulaDiogo0812Json from "../../seed/aula_2026-12-08_diogo.json";
import alunoJson from "../../seed/aluno_ricardo.json";
import type { Aula, Bloco, Cartao, DB, Origem, Tema, VocabItem } from "./tipos";
import { normalizar } from "./texto";
import { somarDias } from "./datas";

export const BLOCOS: Bloco[] = (blocosJson as { blocos: Bloco[] }).blocos;
export const ALUNO = alunoJson.aluno;
export const ERROS_FREQUENTES = alunoJson.erros_frequentes;
export const PERSONAGENS = Object.keys(alunoJson.aluno.personagens_da_mentoria);

export const VERSAO_DB = 1;

export function nomeBloco(id: number): string {
  return `Bloco ${String(id).padStart(2, "0")}`;
}

// --- Aulas iniciais ---------------------------------------------------------

function aulaDiogo(): Aula {
  const a = aulaDiogoJson as unknown as Aula;
  const temas = a.temas.map((t) =>
    t.n === 3 && t.completar ? { ...t, completar: { ...t.completar, modelo_pt: "Preciso resolver ___." } } : t,
  );
  return { ...a, origem: "diogo", temas };
}

function aulasLLS(): Aula[] {
  const extras: Record<string, { id: string; titulo: string; insight: string; data: string }> = {
    "05": {
      id: "lls-05",
      titulo: "Daily Routine — Morning",
      insight: "Conectores para contar a rotina em ordem: first, after that, then, next, later, finally. wake up, get dressed, brush my teeth, have a shower.",
      data: "2026-11-01",
    },
    "08": {
      id: "lls-08",
      titulo: "Days, Months & Seasons",
      insight: "ON + dia da semana (on Monday), IN + mês/estação (in December, in autumn), AT + horário (at six). At the weekend é o jeito britânico.",
      data: "2026-11-15",
    },
  };
  return alunoJson.outras_aulas.map((o) => {
    const num = o.aula.slice(0, 2);
    const e = extras[num];
    const tema: Tema = { n: 1, titulo: e.titulo, assunto: num === "05" ? "rotina" : "tempo", insight: e.insight, frases: o.frases };
    return {
      id: e.id,
      professor: "LLS",
      data: e.data,
      titulo: e.titulo,
      origem: "lls",
      temas: [tema],
    };
  });
}

/** Aulas do Diogo que vêm prontas no app (as mais novas entram no aparelho na próxima abertura). */
function aulasDiogoFixas(): Aula[] {
  return [aulaDiogo0812Json as unknown as Aula].map((a) => ({ ...a, origem: "diogo" as const }));
}

export function aulasIniciais(): Aula[] {
  return [aulaDiogo(), ...aulasDiogoFixas(), ...aulasLLS()];
}

/**
 * Coloca no banco do aparelho as aulas fixas que ainda não estão lá (com os cartões)
 * e atualiza o conteúdo das que já estão (traduções, pronúncias, exemplos), sem mexer
 * no progresso nem na revisão espaçada. Devolve o mesmo objeto quando não há nada novo.
 */
export function sincronizarAulasFixas(db: DB, dia: string): DB {
  const ids = new Set(db.aulas.map((a) => a.id));
  let atual = db;
  const fixas = aulasIniciais();
  for (const aula of fixas) {
    if (ids.has(aula.id)) continue;
    const comAula = { ...atual, aulas: [...atual.aulas, aula] };
    atual = { ...comAula, cartoes: [...comAula.cartoes, ...adicionarCartoesDaAula(comAula, aula, dia)] };
  }

  // Conteúdo atualizado das aulas que já estavam no aparelho.
  const porId = new Map(fixas.map((a) => [a.id, a]));
  let mudouAula = false;
  const aulas = atual.aulas.map((a) => {
    const f = porId.get(a.id);
    if (!f || JSON.stringify(f.temas) === JSON.stringify(a.temas) && f.titulo === a.titulo) return a;
    mudouAula = true;
    return { ...a, titulo: f.titulo, temas: f.temas };
  });

  // Cartões: só o texto (pronúncia, tradução, exemplo); intervalos e acertos ficam.
  const textos = new Map<string, NovoCartao>();
  for (const a of fixas) for (const n of cartoesDaAula(a)) if (!textos.has(idCartao(n.verso_en))) textos.set(idCartao(n.verso_en), n);
  let mudouCartao = false;
  const cartoes = atual.cartoes.map((c) => {
    const n = textos.get(c.id);
    if (!n) return c;
    const doConteudo = c.origem === "aula" || c.origem === "lls";
    const novo = {
      ...c,
      pron: n.pron ?? c.pron,
      ...(doConteudo ? { frente_pt: n.frente_pt, exemplo_en: n.exemplo_en ?? c.exemplo_en, exemplo_pt: n.exemplo_pt ?? c.exemplo_pt } : {}),
    };
    if (novo.pron === c.pron && novo.frente_pt === c.frente_pt && novo.exemplo_en === c.exemplo_en && novo.exemplo_pt === c.exemplo_pt) return c;
    mudouCartao = true;
    return novo;
  });

  if (!mudouAula && !mudouCartao) return atual;
  return { ...atual, ...(mudouAula ? { aulas } : {}), ...(mudouCartao ? { cartoes } : {}) };
}

// --- Cartões ----------------------------------------------------------------

export function idCartao(en: string): string {
  return "c-" + normalizar(en).replace(/\s+/g, "-").slice(0, 80);
}

interface NovoCartao {
  frente_pt: string;
  verso_en: string;
  pron?: string;
  exemplo_en?: string;
  exemplo_pt?: string;
  origem: Origem;
  rotulo: string;
}

function criarCartao(n: NovoCartao, ordem: number, dia: string): Cartao {
  return {
    id: idCartao(n.verso_en),
    ...n,
    ease: 2.5,
    intervalo_dias: 0,
    proxima_revisao: dia,
    acertos: 0,
    acertos_seguidos: 0,
    erros: 0,
    estado: "novo",
    ordem,
  };
}

/** Procura, entre as frases do tema, um exemplo que use o termo do vocabulário. */
function exemploPara(v: VocabItem, tema: Tema): { en: string; pt: string } | undefined {
  const alvo = normalizar(v.en);
  const f = (tema.frases ?? []).find((fr) => ` ${normalizar(fr.en)} `.includes(` ${alvo} `));
  return f && normalizar(f.en) !== alvo ? { en: f.en, pt: f.pt } : undefined;
}

export function cartoesDaAula(aula: Aula): NovoCartao[] {
  const rotulo =
    aula.origem === "lls" ? `LLS · ${aula.titulo}` : `Aula ${aula.data.slice(8, 10)}/${aula.data.slice(5, 7)}`;
  const origem: Origem = aula.origem === "lls" ? "lls" : "aula";
  const out: NovoCartao[] = [];
  for (const t of aula.temas) {
    for (const v of t.vocab ?? []) {
      const ex = exemploPara(v, t);
      out.push({ frente_pt: v.pt, verso_en: v.en, pron: v.pron, exemplo_en: ex?.en, exemplo_pt: ex?.pt, origem, rotulo });
    }
    for (const f of t.frases ?? []) {
      out.push({ frente_pt: f.pt, verso_en: f.en, pron: f.pron, origem, rotulo });
    }
  }
  return out;
}

const PT_APRENDENDO: Record<string, { pt: string; ex: string; exPt: string; pron?: string }> = {
  always: { pt: "sempre", ex: "I always go to the gym in the morning.", exPt: "Sempre vou à academia de manhã.", pron: "ól-ueiz" },
  early: { pt: "cedo", ex: "I wake up early.", exPt: "Acordo cedo.", pron: "ârli" },
  usually: { pt: "geralmente", ex: "I usually have a coffee after the gym.", exPt: "Geralmente tomo um café depois da academia.", pron: "iú-juali" },
  sometimes: { pt: "às vezes", ex: "Sometimes I work at the weekend.", exPt: "Às vezes trabalho no fim de semana.", pron: "sâm-taimz" },
  never: { pt: "nunca", ex: "I never work on Sunday.", exPt: "Nunca trabalho no domingo.", pron: "néva" },
};

/** Banco inicial: todas as aulas e cartões gerados a partir de todos os seeds. */
export function criarDBInicial(dia: string): DB {
  const aulas = aulasIniciais();
  const mapa = new Map<string, Cartao>();
  let ordem = 0;

  const adicionar = (n: NovoCartao, ajuste?: (c: Cartao) => Cartao) => {
    const c = criarCartao(n, ordem++, dia);
    if (mapa.has(c.id)) return;
    mapa.set(c.id, ajuste ? ajuste(c) : c);
  };

  // 1) Vocabulário difícil do aluno: já entra como "difícil" e vence hoje.
  for (const v of alunoJson.vocabulario.dificeis) {
    adicionar(
      { frente_pt: v.pt, verso_en: v.en, pron: "pron" in v ? (v as { pron?: string }).pron : undefined, exemplo_en: v.ex, exemplo_pt: exemploPt(v.ex), origem: "vocab", rotulo: "Vocabulário" },
      (c) => ({ ...c, estado: "dificil", intervalo_dias: 1, introduzido_em: somarDias(dia, -1) }),
    );
  }
  // 2) Erros frequentes: cartão "como se diz certo".
  for (const e of alunoJson.erros_frequentes) {
    adicionar(
      { frente_pt: `Corrija: “${e.errado}”`, verso_en: e.certo, exemplo_en: undefined, exemplo_pt: e.porque, origem: "erro", rotulo: "Erros frequentes" },
      (c) => ({ ...c, estado: "dificil", intervalo_dias: 1, erros: 1, introduzido_em: somarDias(dia, -1) }),
    );
  }
  // 3) Aulas do Diogo, da mais recente para a mais antiga — os novos delas vêm primeiro.
  const doDiogo = aulas.filter((a) => a.origem === "diogo").sort((a, b) => b.data.localeCompare(a.data));
  for (const a of doDiogo) for (const n of cartoesDaAula(a)) adicionar(n);
  // 4) Palavras que ele está aprendendo.
  for (const w of alunoJson.vocabulario.aprendendo) {
    const info = PT_APRENDENDO[w];
    if (info) adicionar({ frente_pt: info.pt, verso_en: w, pron: info.pron, exemplo_en: info.ex, exemplo_pt: info.exPt, origem: "vocab", rotulo: "Vocabulário" });
  }
  // 5) Aulas da LLS.
  for (const a of aulas.filter((x) => x.origem === "lls")) for (const n of cartoesDaAula(a)) adicionar(n);
  // 6) Frases dos 10 blocos da mentoria (construir).
  for (const b of BLOCOS) {
    for (const f of b.construir) {
      adicionar({ frente_pt: f.pt, verso_en: f.en, origem: "bloco", rotulo: nomeBloco(b.id) });
    }
  }
  // 7) Vocabulário já fixado: fica fora da fila por um tempo.
  for (const v of alunoJson.vocabulario.fixadas) {
    adicionar({ frente_pt: v.pt, verso_en: v.en, origem: "vocab", rotulo: "Vocabulário" }, (c) => ({
      ...c,
      estado: "fixado",
      intervalo_dias: 30,
      acertos: 3,
      acertos_seguidos: 3,
      proxima_revisao: somarDias(dia, 30),
      introduzido_em: somarDias(dia, -30),
    }));
  }

  return {
    versao: VERSAO_DB,
    aulas,
    cartoes: Array.from(mapa.values()),
    tentativas: [],
    dias: {},
    progresso: { temasEstudados: [], construirFeitas: [], interagirFeitas: [], dialogosFeitos: [], aulasAbertas: [] },
  };
}

function exemploPt(ex?: string): string | undefined {
  const t: Record<string, string> = {
    "Sorry I'm late.": "Desculpa o atraso.",
    "I didn't catch your name.": "Não peguei seu nome.",
    "I often work at the weekend.": "Frequentemente trabalho no fim de semana.",
  };
  return ex ? t[ex] : undefined;
}

/** Adiciona os cartões de uma aula nova (importada) sem duplicar. */
export function adicionarCartoesDaAula(db: DB, aula: Aula, dia: string): Cartao[] {
  const existentes = new Set(db.cartoes.map((c) => c.id));
  // Os novos da aula mais recente entram à frente na fila de novos.
  const menorOrdem = Math.min(0, ...db.cartoes.map((c) => c.ordem));
  const novos = cartoesDaAula(aula);
  const out: Cartao[] = [];
  novos.forEach((n, i) => {
    const c = criarCartao(n, menorOrdem - novos.length + i, dia);
    if (!existentes.has(c.id)) {
      existentes.add(c.id);
      out.push(c);
    }
  });
  return out;
}
