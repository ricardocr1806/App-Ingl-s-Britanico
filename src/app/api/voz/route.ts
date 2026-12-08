// Voz britânica neural (Cloudflare Workers AI, Deepgram Aura-2 "draco": homem, sotaque britânico).
// GET /api/voz?t=texto → MP3. Cada frase é gerada uma vez e fica no cache.
import { getCloudflareContext } from "@opennextjs/cloudflare";

const MODELO = "@cf/deepgram/aura-2-en";
const VOZ = "draco";
const MAX_LETRAS = 400;
// 0,18 s de silêncio (MP3 24 kHz mono, mesmo formato da voz): evita que o celular corte o começo da frase.
const SILENCIO = Uint8Array.from(atob("//NkxAAAAANIAAAAAExBTUVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NkxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NkxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NkxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NkxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NkxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NkxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NkxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NkxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NkxHwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV"), (c) => c.charCodeAt(0));

type Ai = { run: (modelo: string, entrada: Record<string, unknown>) => Promise<unknown> };

export async function GET(request: Request) {
  const texto = (new URL(request.url).searchParams.get("t") ?? "").trim();
  if (!texto || texto.length > MAX_LETRAS) return new Response("Texto inválido.", { status: 400 });

  const cache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  const chave = new Request(`https://cache.local/voz/${VOZ}/v2?t=${encodeURIComponent(texto)}`);
  const guardado = await cache?.match(chave);
  if (guardado) return guardado;

  let ai: Ai | undefined;
  try {
    const { env } = await getCloudflareContext({ async: true });
    ai = (env as unknown as { AI?: Ai }).AI;
  } catch {
    ai = undefined;
  }
  if (!ai) return new Response("Voz britânica indisponível aqui.", { status: 503 });

  try {
    const saida = await ai.run(MODELO, { text: texto, speaker: VOZ, encoding: "mp3" });
    const corpo = await paraBytes(saida);
    if (!corpo?.byteLength) return new Response("Falha ao gerar a voz.", { status: 502 });
    const comSilencio = new Uint8Array(SILENCIO.length + corpo.byteLength);
    comSilencio.set(SILENCIO, 0);
    comSilencio.set(new Uint8Array(corpo), SILENCIO.length);
    const resposta = new Response(comSilencio, {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=31536000, immutable" },
    });
    await cache?.put(chave, resposta.clone());
    return resposta;
  } catch {
    return new Response("Falha ao gerar a voz.", { status: 502 });
  }
}

/** O Workers AI pode devolver o áudio como stream, bytes, Response ou base64. */
async function paraBytes(saida: unknown): Promise<ArrayBuffer | null> {
  if (saida instanceof Response) return saida.arrayBuffer();
  if (saida instanceof ReadableStream || saida instanceof ArrayBuffer || saida instanceof Uint8Array)
    return new Response(saida as BodyInit).arrayBuffer();
  const audio = (saida as { audio?: unknown } | null)?.audio;
  if (typeof audio === "string") return Uint8Array.from(atob(audio), (c) => c.charCodeAt(0)).buffer;
  return null;
}
