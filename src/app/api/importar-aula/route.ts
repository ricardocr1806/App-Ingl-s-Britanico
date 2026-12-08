import Anthropic from "@anthropic-ai/sdk";
import { iaConfigurada, importarAula, type ArquivoAula } from "@/lib/ia-servidor";

export const maxDuration = 300;

const MAX_BYTES = 4 * 1024 * 1024;
const IMAGENS = ["image/jpeg", "image/png", "image/gif", "image/webp"];

export async function POST(req: Request) {
  if (!iaConfigurada()) {
    return Response.json({ erro: "IA não configurada (falta ANTHROPIC_API_KEY no servidor)." }, { status: 503 });
  }
  const form = await req.formData().catch(() => null);
  if (!form) return Response.json({ erro: "Envie os arquivos da aula." }, { status: 400 });

  const arquivos: ArquivoAula[] = [];
  let total = 0;
  for (const item of form.getAll("arquivos")) {
    if (!(item instanceof File)) continue;
    total += item.size;
    const ehPdf = item.type === "application/pdf" || item.name.toLowerCase().endsWith(".pdf");
    if (!ehPdf && !IMAGENS.includes(item.type)) {
      return Response.json({ erro: `Formato não suportado: ${item.name}. Use PDF, JPG, PNG ou WEBP.` }, { status: 400 });
    }
    const base64 = Buffer.from(await item.arrayBuffer()).toString("base64");
    arquivos.push({ tipo: ehPdf ? "pdf" : "imagem", mime: ehPdf ? "application/pdf" : item.type, base64, nome: item.name });
  }
  if (!arquivos.length) return Response.json({ erro: "Nenhum arquivo recebido." }, { status: 400 });
  if (total > MAX_BYTES) return Response.json({ erro: "Arquivos grandes demais (máx. 4 MB no total)." }, { status: 413 });

  const professor = String(form.get("professor") || "Diogo").slice(0, 60);
  const data = /^\d{4}-\d{2}-\d{2}$/.test(String(form.get("data"))) ? String(form.get("data")) : new Date().toISOString().slice(0, 10);

  try {
    const aula = await importarAula(arquivos, { professor, data });
    return Response.json({ aula, arquivos: arquivos.map((a) => a.nome) });
  } catch (e) {
    let msg = e instanceof Error ? e.message : "Erro desconhecido.";
    if (e instanceof Anthropic.AuthenticationError) msg = "Chave da API inválida.";
    else if (e instanceof Anthropic.RateLimitError) msg = "Limite da API atingido. Tente em alguns minutos.";
    else if (e instanceof Anthropic.APIError) msg = `Erro da API (${e.status ?? "?"}): ${e.message}`;
    return Response.json({ erro: msg }, { status: 502 });
  }
}
