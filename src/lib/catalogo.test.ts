import { describe, expect, it } from "vitest";
import { criarDBInicial } from "./conteudo";
import { catalogo, descreverFiltro, filtrar, progressoTrilha, proximaSessao } from "./catalogo";
import type { DB } from "./tipos";

const dia = "2026-12-15";

function comNotas(db: DB, ids: string[], etapa: "entender" | "repetir" | "falar", n = 10): DB {
  const dominio = { ...(db.progresso.dominio ?? {}) };
  for (const id of ids) dominio[id] = { ...dominio[id], [etapa]: n };
  return { ...db, progresso: { ...db.progresso, dominio } };
}

describe("catálogo", () => {
  const db = criarDBInicial(dia);
  const todos = catalogo(db);

  it("separa por assunto: modais perfeitos só tem should/could/might/must/would have", () => {
    const mp = filtrar(todos, { assunto: "modais-perfeitos", tipo: "frase" });
    expect(mp.length).toBeGreaterThan(80);
    expect(mp.every((it) => /(should|could|would|might|must|can't|shouldn't|couldn't|wouldn't)(n't)? (not )?have|have /i.test(it.en))).toBe(true);
    expect(filtrar(todos, { assunto: "modais" }).some((it) => /should|could|would|can/i.test(it.en))).toBe(true);
  });

  it("separa por tipo e segue ordem crescente (palavras antes de frases longas)", () => {
    const aula2 = filtrar(todos, { aula: "diogo-2026-12-08" });
    expect(aula2[0].tipo).toBe("palavra");
    const niveis = aula2.map((i) => i.nivel);
    expect([...niveis].sort((a, b) => a - b)).toEqual(niveis);
    expect(filtrar(todos, { tipo: "dialogo" }).every((i) => i.tipo === "dialogo")).toBe(true);
    expect(descreverFiltro(db, { aula: "diogo-2026-12-08", tipo: "frase" })).toBe("Aula 2 · Frases");
  });

  it("a trilha leva o lote por entender → repetir → falar e depois passa ao próximo lote", () => {
    const itens = filtrar(todos, { aula: "diogo-2026-12-08", tipo: "palavra" });
    let s = proximaSessao(db, itens);
    expect(s.etapa).toBe("entender");
    const lote = s.itens.map((i) => i.id);
    let d = comNotas(db, lote, "entender");
    s = proximaSessao(d, itens);
    expect(s.etapa).toBe("repetir");
    expect(s.itens.map((i) => i.id)).toEqual(lote);
    d = comNotas(d, lote, "repetir");
    expect(proximaSessao(d, itens).etapa).toBe("falar");
    d = comNotas(d, lote, "falar");
    s = proximaSessao(d, itens);
    expect(s.etapa).toBe("entender");
    expect(s.itens.some((i) => lote.includes(i.id))).toBe(false);
    expect(progressoTrilha(d, itens).falar).toBe(lote.length);
  });
});
