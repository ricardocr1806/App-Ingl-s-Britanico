import { describe, expect, it } from "vitest";
import { BLOCOS, criarDBInicial } from "./conteudo";
import { filaDoDia } from "./srs";
import { itensConstruirHoje, progressoBloco, sequenciaDias, treinoDeHoje } from "./treino";

const dia = "2026-12-08";

describe("seeds", () => {
  it("tem 10 blocos com 9 + 9 + 3", () => {
    expect(BLOCOS).toHaveLength(10);
    for (const b of BLOCOS) {
      expect(b.construir).toHaveLength(9);
      expect(b.interagir).toHaveLength(9);
      expect(b.conversar).toHaveLength(3);
    }
  });

  it("gera cartões de todos os seeds, sem duplicar", () => {
    const db = criarDBInicial(dia);
    const ids = db.cartoes.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(db.aulas.map((a) => a.id)).toEqual(["diogo-2026-12-04", "lls-05", "lls-08"]);
    const origens = new Set(db.cartoes.map((c) => c.origem));
    for (const o of ["aula", "bloco", "lls", "vocab", "erro"]) expect(origens.has(o as never)).toBe(true);
    expect(db.cartoes.find((c) => c.verso_en === "late")?.estado).toBe("dificil");
    expect(db.cartoes.find((c) => c.verso_en === "busy")?.estado).toBe("fixado");
  });

  it("fila do primeiro dia respeita o teto de 20", () => {
    const db = criarDBInicial(dia);
    const fila = filaDoDia(db.cartoes, dia);
    expect(fila).toHaveLength(20);
    expect(fila[0].estado).toBe("dificil");
  });
});

describe("treino de hoje", () => {
  it("monta os 4 passos e 5 frases para construir", () => {
    const db = criarDBInicial(dia);
    const passos = treinoDeHoje(db, dia);
    expect(passos.map((p) => p.chave)).toEqual(["revisar", "aula", "construir", "conversar"]);
    expect(passos[1].detalhe).toContain("Acordar");
    expect(passos[3].detalhe).toContain("Beto");
    expect(itensConstruirHoje(db, dia)).toHaveLength(5);
    expect(progressoBloco(db, BLOCOS[0]).construir).toBe(0);
  });

  it("conta a sequência de dias", () => {
    const db = criarDBInicial(dia);
    db.dias["2026-12-06"] = { itens: 3, segundos: 0 };
    db.dias["2026-12-07"] = { itens: 1, segundos: 0 };
    expect(sequenciaDias(db, dia)).toBe(2);
    db.dias[dia] = { itens: 1, segundos: 0 };
    expect(sequenciaDias(db, dia)).toBe(3);
  });
});
