import { describe, expect, it } from "vitest";
import { BLOCOS, criarDBInicial } from "./conteudo";
import { filaDoDia } from "./srs";
import { filaDaAula, idsCartoesDaAula, itensConstruirHoje, numeroAula, progressoBloco, rotuloAula, sequenciaDias, treinoDeHoje } from "./treino";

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
    expect(db.aulas.map((a) => a.id)).toEqual(["diogo-2026-12-04", "diogo-2026-12-08", "lls-05", "lls-08"]);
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
    expect(passos[1].detalhe).toContain("Primeira vez");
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

describe("aula de 08/12 e sincronização", () => {
  it("entra num banco antigo sem perder o progresso, uma vez só", async () => {
    const { criarDBInicial, sincronizarAulasFixas } = await import("./conteudo");
    const db = criarDBInicial("2026-12-07");
    const antigo = { ...db, aulas: db.aulas.filter((a) => a.id !== "diogo-2026-12-08"), progresso: { ...db.progresso, temasEstudados: ["diogo-2026-12-04#1"] } };
    antigo.cartoes = antigo.cartoes.filter((c) => !c.rotulo.startsWith("Aula 08/12"));
    const novo = sincronizarAulasFixas(antigo, "2026-12-08");
    expect(novo.aulas.some((a) => a.id === "diogo-2026-12-08")).toBe(true);
    expect(novo.progresso.temasEstudados).toEqual(["diogo-2026-12-04#1"]);
    expect(novo.cartoes.length).toBeGreaterThan(antigo.cartoes.length);
    expect(new Set(novo.cartoes.map((c) => c.id)).size).toBe(novo.cartoes.length);
    expect(sincronizarAulasFixas(novo, "2026-12-08")).toBe(novo);
  });
});

describe("revisão por aula", () => {
  it("numera as aulas do professor por data e não numera as LLS", () => {
    const db = criarDBInicial("2026-12-14");
    const a1 = db.aulas.find((a) => a.id === "diogo-2026-12-04")!;
    const a2 = db.aulas.find((a) => a.id === "diogo-2026-12-08")!;
    expect(rotuloAula(a1, db.aulas)).toBe("Aula 1 · 04/12");
    expect(rotuloAula(a2, db.aulas)).toBe("Aula 2 · 08/12");
    expect(numeroAula(db.aulas, db.aulas.find((a) => a.origem === "lls")!)).toBeUndefined();
  });
  it("a fila da aula só tem cartões daquela aula", () => {
    const db = criarDBInicial("2026-12-14");
    const a2 = db.aulas.find((a) => a.id === "diogo-2026-12-08")!;
    const fila = filaDaAula(db.cartoes, a2, "2026-12-14");
    expect(fila).toHaveLength(20);
    const ids = idsCartoesDaAula(a2);
    expect(fila.every((c) => ids.has(c.id))).toBe(true);
  });
});

describe("pronúncias", () => {
  it("todas as frases e palavras das aulas do Diogo têm a forma de falar", () => {
    const db = criarDBInicial("2026-12-14");
    for (const a of db.aulas.filter((x) => x.origem === "diogo"))
      for (const t of a.temas) for (const it of [...(t.vocab ?? []), ...(t.frases ?? [])]) expect(it.pron, it.en).toBeTruthy();
    const said = db.cartoes.find((c) => c.verso_en === "said");
    expect(said?.pron).toBe("sed");
  });
  it("leva a pronúncia nova para um aparelho antigo sem mexer na revisão", async () => {
    const { sincronizarAulasFixas } = await import("./conteudo");
    const db = criarDBInicial("2026-12-14");
    const antigo = {
      ...db,
      aulas: db.aulas.map((a) => ({ ...a, temas: a.temas.map((t) => ({ ...t, frases: t.frases?.map((f) => ({ ...f, pron: undefined })) })) })),
      cartoes: db.cartoes.map((c) => ({ ...c, pron: undefined, intervalo_dias: 9 })),
    };
    const novo = sincronizarAulasFixas(antigo, "2026-12-14");
    const c = novo.cartoes.find((x) => x.verso_en === "I should have been more patient.")!;
    expect(c.pron).toBe("ai xúdav bín mó pêixant");
    expect(c.intervalo_dias).toBe(9);
    expect(sincronizarAulasFixas(novo, "2026-12-14")).toBe(novo);
  });
});
