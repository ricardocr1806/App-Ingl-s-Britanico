// Confere o pedido enviado à API da Anthropic usando um servidor falso local (sem custo).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import http from "node:http";
import type { AddressInfo } from "node:net";

let servidor: http.Server;
let ultimoCorpo: Record<string, unknown> = {};
let ultimosCabecalhos: http.IncomingHttpHeaders = {};
let respostaJson = "{}";

function mensagem(texto: string) {
  return {
    id: "msg_teste",
    type: "message",
    role: "assistant",
    model: "claude-opus-5-5",
    content: [{ type: "text", text: texto }],
    stop_reason: "end_turn",
    stop_sequence: null,
    usage: { input_tokens: 10, output_tokens: 10 },
  };
}

beforeAll(async () => {
  servidor = http.createServer((req, res) => {
    let corpo = "";
    req.on("data", (c) => (corpo += c));
    req.on("end", () => {
      ultimoCorpo = JSON.parse(corpo);
      ultimosCabecalhos = req.headers;
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(mensagem(respostaJson)));
    });
  });
  await new Promise<void>((r) => servidor.listen(0, r));
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
  process.env.ANTHROPIC_API_KEY = "chave-de-teste";
});

afterAll(() => servidor.close());

describe("avaliarFala", () => {
  it("envia saída estruturada, effort baixo e fallback; devolve a nota limitada a 0–10", async () => {
    const { avaliarFala } = await import("./ia-servidor");
    respostaJson = JSON.stringify({
      correta: false,
      nota: 12,
      forma_certa: "I've got to sort something out with Vanusa later.",
      destaques: ["to", "out"],
      porque: "Depois de have got vem to + verbo; o out fecha o sort out.",
      aceitavel_tambem: [],
      aviso_transcricao: "",
    });
    const r = await avaliarFala({
      frase_pt: "Tenho que resolver uma coisa com a Vanusa mais tarde.",
      alvo_en: "I've got to sort something out with Vanusa later.",
      transcricao: "I've got sort something with Vanusa later",
    });
    expect(r.nota).toBe(10);
    expect(r.destaques).toEqual(["to", "out"]);
    expect(ultimoCorpo.model).toBe("claude-opus-5-5");
    expect(ultimoCorpo.fallbacks).toBe("default");
    expect(String(ultimosCabecalhos["anthropic-beta"])).toContain("server-side-fallback-2026-07-01");
    const oc = ultimoCorpo.output_config as { effort: string; format: { type: string; schema: { properties: object } } };
    expect(oc.effort).toBe("low");
    expect(oc.format.type).toBe("json_schema");
    expect(Object.keys(oc.format.schema.properties)).toContain("forma_certa");
  });
});

describe("importarAula", () => {
  it("envia o PDF como documento e lê a aula no formato do seed", async () => {
    const { importarAula } = await import("./ia-servidor");
    respostaJson = JSON.stringify({
      titulo: "Teste",
      data: "2026-12-11",
      professor: "Diogo",
      temas: [
        {
          n: 1,
          titulo: "Have got",
          insight: "I've got = eu tenho.",
          vocab: [],
          frases: [{ en: "I've got a meeting at seven.", pt: "Tenho uma reunião às 7.", pron: "aiv gót a míting ét séven" }],
          completar: null,
          pratica: [],
          correcoes: [{ original: "I have gota meeting", corrigido: "I've got a meeting", porque: "gota não existe" }],
        },
      ],
    });
    const aula = await importarAula([{ tipo: "pdf", mime: "application/pdf", base64: "JVBERi0=", nome: "aula.pdf" }], { professor: "Diogo", data: "2026-12-11" });
    expect(aula.temas[0].correcoes[0].corrigido).toBe("I've got a meeting");
    const msgs = ultimoCorpo.messages as { content: { type: string }[] }[];
    expect(msgs[0].content[0].type).toBe("document");
    expect(msgs[0].content.at(-1)!.type).toBe("text");
  });
});
