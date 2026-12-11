import { describe, expect, it } from "vitest";
import { avaliarLocal, conferirSignificado, iguais, normalizar, partesDestacadas } from "./texto";

describe("normalizar", () => {
  it("ignora pontuação, maiúsculas e apóstrofo curvo", () => {
    expect(normalizar("I’m all right.")).toBe("i am all right");
    expect(iguais("I've got a lot to do.", "i have got a lot to do")).toBe(true);
    expect(iguais("I wake up at 6", "I wake up at six.")).toBe(true);
    expect(iguais("I'm alright", "I’m all right.")).toBe(true);
  });
});

describe("avaliarLocal", () => {
  it("aprova só a frase certa", () => {
    expect(avaliarLocal("I’m all right.", "I'm all right").correta).toBe(true);
    const r = avaliarLocal("I've got to sort something out with Vanusa later.", "I've got sort something with Vanusa later");
    expect(r.correta).toBe(false);
    expect(r.nota).toBeLessThanOrEqual(7);
    expect(r.destaques).toEqual(expect.arrayContaining(["to", "out"]));
  });
  it("não ouviu nada", () => {
    expect(avaliarLocal("Hello.", "").nota).toBe(0);
  });
});

describe("partesDestacadas", () => {
  it("destaca palavras e contrações", () => {
    const p = partesDestacadas("I've got to sort something out with Vanusa later.", ["to", "out"]);
    expect(p.filter((x) => x.destaque).map((x) => x.texto.trim())).toEqual(["to", "out"]);
    const q = partesDestacadas("I’m all right.", ["I’m"]);
    expect(q[0]).toEqual({ texto: "I’m", destaque: true });
  });
});

describe("conferirSignificado", () => {
  it("aceita a tradução com outras palavras e sem acento", () => {
    expect(conferirSignificado("A primeira vez que eu o conheci, ele disse…", "a primeira vez que conheci ele, ele disse").correta).toBe(true);
    expect(conferirSignificado("Eu deveria ter dito isso.", "eu deveria ter dito").correta).toBe(true);
  });
  it("aceita uma das alternativas", () => {
    expect(conferirSignificado("tempo / vez", "vez").correta).toBe(true);
  });
  it("recusa resposta diferente ou vazia", () => {
    expect(conferirSignificado("Eu deveria ter dito isso.", "onde estão as chaves").correta).toBe(false);
    expect(conferirSignificado("Eu deveria ter dito isso.", "").correta).toBe(false);
  });
});
