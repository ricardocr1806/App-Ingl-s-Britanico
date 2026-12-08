// Revisão espaçada (seção 7.1), no estilo SM-2 simplificado.
import type { Cartao } from "./tipos";
import { somarDias } from "./datas";

export type Resposta = "errei" | "dificil" | "lembrei";

export const LIMITE_NOVOS_DIA = 10;
export const LIMITE_FILA = 20;

export function proximoIntervalo(c: Cartao, r: Resposta): number {
  if (r === "errei") return 1;
  if (r === "dificil") return Math.max(3, Math.round(c.intervalo_dias * 1.2));
  // lembrei: 7 dias na primeira vez, depois × 2,5
  if (c.intervalo_dias < 7) return 7;
  return Math.round(c.intervalo_dias * 2.5);
}

export function responder(c: Cartao, r: Resposta, dia: string): Cartao {
  const intervalo = proximoIntervalo(c, r);
  const n: Cartao = {
    ...c,
    intervalo_dias: intervalo,
    proxima_revisao: somarDias(dia, intervalo),
    revisado_em: dia,
    introduzido_em: c.introduzido_em ?? dia,
  };
  if (r === "errei") {
    n.erros = c.erros + 1;
    n.acertos_seguidos = 0;
    n.estado = "dificil";
    n.ease = Math.max(1.3, c.ease - 0.2);
  } else if (r === "dificil") {
    n.acertos = c.acertos + 1;
    n.acertos_seguidos = 0;
    n.estado = c.estado === "dificil" ? "dificil" : "aprendendo";
    n.ease = Math.max(1.3, c.ease - 0.15);
  } else {
    n.acertos = c.acertos + 1;
    n.acertos_seguidos = c.acertos_seguidos + 1;
    n.estado = "aprendendo";
    if (n.acertos_seguidos >= 3 && intervalo >= 21) n.estado = "fixado";
  }
  return n;
}

export function rotuloIntervalo(dias: number): string {
  if (dias <= 1) return "amanhã";
  if (dias < 31) return `em ${dias} dias`;
  const meses = Math.round(dias / 30);
  return meses <= 1 ? "em 1 mês" : `em ${meses} meses`;
}

// Fila do dia: vencidos primeiro, depois difíceis, depois até 10 novos. Teto de 20.
export function filaDoDia(cartoes: Cartao[], dia: string): Cartao[] {
  const vistos = cartoes.filter((c) => c.estado !== "novo");
  const vencidos = vistos
    .filter((c) => c.proxima_revisao <= dia && c.estado !== "dificil")
    .sort((a, b) => a.proxima_revisao.localeCompare(b.proxima_revisao) || a.ordem - b.ordem);
  const dificeis = vistos
    .filter((c) => c.proxima_revisao <= dia && c.estado === "dificil")
    .sort((a, b) => a.proxima_revisao.localeCompare(b.proxima_revisao) || a.ordem - b.ordem);

  const novosHoje = cartoes.filter((c) => c.introduzido_em === dia && c.estado !== "novo").length;
  const vagasNovos = Math.max(0, LIMITE_NOVOS_DIA - novosHoje);
  const novos = cartoes
    .filter((c) => c.estado === "novo")
    .sort((a, b) => a.ordem - b.ordem)
    .slice(0, vagasNovos);

  return [...vencidos, ...dificeis, ...novos].slice(0, LIMITE_FILA);
}

// Marca uma frase como "errada" fora da revisão: o cartão volta amanhã.
export function reforcarErro(c: Cartao, dia: string): Cartao {
  return {
    ...c,
    estado: "dificil",
    erros: c.erros + 1,
    acertos_seguidos: 0,
    intervalo_dias: 1,
    proxima_revisao: somarDias(dia, 1),
    introduzido_em: c.introduzido_em ?? dia,
  };
}
