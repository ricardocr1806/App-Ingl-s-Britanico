"use client";
// Armazenamento local (localStorage) com assinatura reativa.
// Um aluno só, sem login: os dados ficam no aparelho. Há exportar/importar backup.
import { use, useSyncExternalStore } from "react";
import { browser } from "react-dom";
import type { Aula, Avaliacao, Cartao, DB, DiaTreino, TipoTentativa } from "./tipos";
import { adicionarCartoesDaAula, criarDBInicial, idCartao, sincronizarAulasFixas, VERSAO_DB } from "./conteudo";
import { hoje } from "./datas";
import { reforcarErro, responder, type Resposta } from "./srs";
import { NOTA_APROVADA, chaveTema } from "./treino";

const CHAVE = "ingles-diogo:db:v1";
const MAX_TENTATIVAS = 600;

let estado: DB | null = null;
const ouvintes = new Set<() => void>();

function carregar(): DB {
  if (estado) return estado;
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (bruto) {
      const db = JSON.parse(bruto) as DB;
      if (db && db.versao === VERSAO_DB && Array.isArray(db.cartoes)) {
        // Aulas novas que vieram numa atualização do app entram aqui.
        estado = sincronizarAulasFixas(db, hoje());
        if (estado !== db) salvar(estado);
        return estado;
      }
    }
  } catch {
    // dados corrompidos: recomeça do seed
  }
  estado = criarDBInicial(hoje());
  salvar(estado);
  return estado;
}

function salvar(db: DB) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(db));
  } catch {
    // armazenamento cheio: mantém em memória
  }
}

function atualizar(fn: (db: DB) => DB) {
  const novo = fn(carregar());
  estado = novo;
  salvar(novo);
  ouvintes.forEach((o) => o());
}

function assinar(fn: () => void) {
  ouvintes.add(fn);
  const aoMudarStorage = (e: StorageEvent) => {
    if (e.key === CHAVE) {
      estado = null;
      fn();
    }
  };
  window.addEventListener("storage", aoMudarStorage);
  return () => {
    ouvintes.delete(fn);
    window.removeEventListener("storage", aoMudarStorage);
  };
}

/** Lê o banco. Só renderiza no navegador (os dados estão no localStorage). */
export function useDB(): DB {
  use(browser("Os dados do aluno ficam no localStorage do aparelho."));
  return useSyncExternalStore(assinar, carregar, carregar);
}

// --- Ações ------------------------------------------------------------------

function comDia(db: DB, fn: (d: DiaTreino) => DiaTreino): DB {
  const dia = hoje();
  const atual = db.dias[dia] ?? { itens: 0, segundos: 0 };
  return { ...db, dias: { ...db.dias, [dia]: fn(atual) } };
}

export function marcarPasso(passo: "revisar" | "aula" | "construir" | "conversar") {
  atualizar((db) => comDia(db, (d) => ({ ...d, [passo]: true, itens: d.itens + (passo === "aula" ? 1 : 0) })));
}

export function somarTempo(segundos: number) {
  if (segundos <= 0) return;
  atualizar((db) => comDia(db, (d) => ({ ...d, segundos: d.segundos + Math.min(segundos, 600) })));
}

export function responderCartao(id: string, r: Resposta) {
  const dia = hoje();
  atualizar((db) => {
    const cartoes = db.cartoes.map((c) => (c.id === id ? responder(c, r, dia) : c));
    return comDia({ ...db, cartoes }, (d) => ({ ...d, itens: d.itens + 1 }));
  });
}

export function marcarTemaEstudado(aulaId: string, n: number) {
  atualizar((db) => {
    const k = chaveTema(aulaId, n);
    if (db.progresso.temasEstudados.includes(k)) return db;
    return { ...db, progresso: { ...db.progresso, temasEstudados: [...db.progresso.temasEstudados, k] } };
  });
}

/** Passo "Aula" do treino de hoje: registra o tema estudado no dia. */
export function marcarAulaDoDia(aulaId: string, n: number) {
  const k = chaveTema(aulaId, n);
  atualizar((db) => {
    const temas = db.progresso.temasEstudados.includes(k) ? db.progresso.temasEstudados : [...db.progresso.temasEstudados, k];
    return comDia({ ...db, progresso: { ...db.progresso, temasEstudados: temas } }, (d) => ({ ...d, aula: true, tema: d.tema ?? k, itens: d.itens + 1 }));
  });
}

export function marcarAulaAberta(aulaId: string) {
  atualizar((db) => {
    if (db.progresso.aulasAbertas.includes(aulaId)) return db;
    return { ...db, progresso: { ...db.progresso, aulasAbertas: [...db.progresso.aulasAbertas, aulaId] } };
  });
}

export function marcarDialogoFeito(id: string) {
  atualizar((db) => {
    if (db.progresso.dialogosFeitos.includes(id)) return db;
    return { ...db, progresso: { ...db.progresso, dialogosFeitos: [...db.progresso.dialogosFeitos, id] } };
  });
}

/**
 * Registra uma tentativa de fala. Nota boa marca a frase como feita;
 * erro faz o cartão da frase voltar amanhã na revisão (cria se não existir).
 */
export function registrarTentativa(
  tipo: TipoTentativa,
  item: { id: string; en: string; pt: string; pron?: string; rotulo: string },
  transcricao: string,
  av: Avaliacao,
) {
  const dia = hoje();
  atualizar((db) => {
    const tentativa = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      ref: item.id,
      tipo,
      transcricao,
      correta: av.correta,
      nota: av.nota,
      feedback: av.porque,
      criado_em: new Date().toISOString(),
    };
    const tentativas = [...db.tentativas, tentativa].slice(-MAX_TENTATIVAS);
    let progresso = db.progresso;
    if (av.correta && av.nota >= NOTA_APROVADA) {
      if (tipo === "construir" && !progresso.construirFeitas.includes(item.id))
        progresso = { ...progresso, construirFeitas: [...progresso.construirFeitas, item.id] };
      if (tipo === "interagir" && !progresso.interagirFeitas.includes(item.id))
        progresso = { ...progresso, interagirFeitas: [...progresso.interagirFeitas, item.id] };
    }
    if (tipo === "entender" || tipo === "repetir" || tipo === "falar") {
      const dominio = { ...(progresso.dominio ?? {}) };
      dominio[item.id] = { ...dominio[item.id], [tipo]: av.correta ? av.nota : Math.min(av.nota, 5) };
      progresso = { ...progresso, dominio };
    }
    let cartoes = db.cartoes;
    if (!av.correta && tipo !== "revisao") {
      const id = idCartao(item.en);
      const existe = cartoes.find((c) => c.id === id);
      if (existe) cartoes = cartoes.map((c) => (c.id === id ? reforcarErro(c, dia) : c));
      else {
        const novo: Cartao = {
          id,
          frente_pt: item.pt,
          verso_en: item.en,
          pron: item.pron,
          origem: "manual",
          rotulo: item.rotulo,
          ease: 2.5,
          intervalo_dias: 1,
          proxima_revisao: dia,
          acertos: 0,
          acertos_seguidos: 0,
          erros: 0,
          estado: "novo",
          ordem: Math.min(0, ...cartoes.map((c) => c.ordem)) - 1,
        };
        cartoes = [...cartoes, reforcarErro(novo, dia)];
      }
    }
    return comDia({ ...db, tentativas, progresso, cartoes }, (d) => ({ ...d, itens: d.itens + 1 }));
  });
}

export function salvarAula(aula: Aula) {
  const dia = hoje();
  atualizar((db) => {
    const outras = db.aulas.filter((a) => a.id !== aula.id);
    const comAula = { ...db, aulas: [...outras, aula] };
    const novos = adicionarCartoesDaAula(comAula, aula, dia);
    return { ...comAula, cartoes: [...comAula.cartoes, ...novos] };
  });
}

export function excluirAula(id: string) {
  atualizar((db) => ({ ...db, aulas: db.aulas.filter((a) => a.id !== id) }));
}

// --- Backup -----------------------------------------------------------------

export function exportarBackup(): string {
  return JSON.stringify(carregar(), null, 1);
}

export function importarBackup(json: string): void {
  const db = JSON.parse(json) as DB;
  if (!db || db.versao !== VERSAO_DB || !Array.isArray(db.cartoes) || !Array.isArray(db.aulas)) {
    throw new Error("Arquivo de backup inválido.");
  }
  atualizar(() => db);
}

export function recomecar(): void {
  atualizar(() => criarDBInicial(hoje()));
}
