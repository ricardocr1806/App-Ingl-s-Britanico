import { describe, expect, it } from "vitest";
import { filaDoDia, proximoIntervalo, responder } from "./srs";
import type { Cartao } from "./tipos";

const base = (p: Partial<Cartao> = {}): Cartao => ({
  id: "c-x",
  frente_pt: "atrasado",
  verso_en: "late",
  origem: "vocab",
  rotulo: "Vocabulário",
  ease: 2.5,
  intervalo_dias: 0,
  proxima_revisao: "2026-12-08",
  acertos: 0,
  acertos_seguidos: 0,
  erros: 0,
  estado: "novo",
  ordem: 0,
  ...p,
});

describe("revisão espaçada (7.1)", () => {
  it("Errei: volta amanhã e fica difícil", () => {
    const c = responder(base({ estado: "aprendendo", intervalo_dias: 20 }), "errei", "2026-12-08");
    expect(c.intervalo_dias).toBe(1);
    expect(c.proxima_revisao).toBe("2026-12-09");
    expect(c.estado).toBe("dificil");
    expect(c.erros).toBe(1);
  });

  it("Difícil: no mínimo 3 dias, depois ×1,2", () => {
    expect(proximoIntervalo(base({ intervalo_dias: 1 }), "dificil")).toBe(3);
    expect(proximoIntervalo(base({ intervalo_dias: 10 }), "dificil")).toBe(12);
  });

  it("Lembrei: 7 dias na primeira vez, depois ×2,5", () => {
    const c1 = responder(base(), "lembrei", "2026-12-08");
    expect(c1.intervalo_dias).toBe(7);
    expect(c1.proxima_revisao).toBe("2026-12-15");
    const c2 = responder(c1, "lembrei", "2026-12-15");
    expect(c2.intervalo_dias).toBe(18);
  });

  it("Fixa com 3 acertos seguidos e intervalo ≥ 21", () => {
    let c = responder(base(), "lembrei", "2026-12-08"); // 7
    c = responder(c, "lembrei", "2026-12-15"); // 18
    expect(c.estado).toBe("aprendendo");
    c = responder(c, "lembrei", "2027-01-02"); // 45
    expect(c.acertos_seguidos).toBe(3);
    expect(c.estado).toBe("fixado");
  });

  it("Fila: vencidos, depois difíceis, depois até 10 novos, teto 20", () => {
    const dia = "2026-12-08";
    const vencidos = Array.from({ length: 4 }, (_, i) => base({ id: `v${i}`, estado: "aprendendo", proxima_revisao: "2026-12-01", ordem: i }));
    const dificeis = Array.from({ length: 3 }, (_, i) => base({ id: `d${i}`, estado: "dificil", proxima_revisao: dia, ordem: 10 + i }));
    const futuros = [base({ id: "f", estado: "aprendendo", proxima_revisao: "2026-12-20" })];
    const novos = Array.from({ length: 15 }, (_, i) => base({ id: `n${i}`, ordem: 100 + i }));
    const fila = filaDoDia([...novos, ...futuros, ...dificeis, ...vencidos], dia);
    expect(fila.map((c) => c.id).slice(0, 7)).toEqual(["v0", "v1", "v2", "v3", "d0", "d1", "d2"]);
    expect(fila.filter((c) => c.estado === "novo")).toHaveLength(10);
    expect(fila).toHaveLength(17);
    expect(fila.some((c) => c.id === "f")).toBe(false);
  });

  it("Fila: novos já introduzidos hoje contam no limite de 10", () => {
    const dia = "2026-12-08";
    const jaVistos = Array.from({ length: 8 }, (_, i) => base({ id: `j${i}`, estado: "aprendendo", introduzido_em: dia, proxima_revisao: "2026-12-15" }));
    const novos = Array.from({ length: 5 }, (_, i) => base({ id: `n${i}`, ordem: i }));
    expect(filaDoDia([...jaVistos, ...novos], dia)).toHaveLength(2);
  });
});
