import Anthropic from "@anthropic-ai/sdk";
import { avaliarFala, iaConfigurada } from "@/lib/ia-servidor";
import { PedidoAvaliacao } from "@/lib/schemas";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!iaConfigurada()) {
    return Response.json({ erro: "IA não configurada (falta ANTHROPIC_API_KEY)." }, { status: 503 });
  }
  const corpo = PedidoAvaliacao.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return Response.json({ erro: "Pedido inválido." }, { status: 400 });
  try {
    const r = await avaliarFala(corpo.data);
    return Response.json(r);
  } catch (e) {
    return Response.json({ erro: mensagemErro(e) }, { status: 502 });
  }
}

function mensagemErro(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return "Chave da API inválida.";
  if (e instanceof Anthropic.RateLimitError) return "Muitas correções seguidas. Espere um pouco.";
  if (e instanceof Anthropic.APIError) return `Erro da API (${e.status ?? "?"}).`;
  return e instanceof Error ? e.message : "Erro desconhecido.";
}
