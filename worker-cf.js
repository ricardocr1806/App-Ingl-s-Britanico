// Entrada do Worker em produção (Cloudflare).
// Os arquivos estáticos (JS, CSS, ícones, sw.js) ficam no KV "ingles-diogo-assets";
// o resto vai para o servidor do Next gerado pelo OpenNext.
import next from "./.open-next/worker.js";

export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";

const TIPOS = {
  js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json",
  png: "image/png",
  jpg: "image/jpeg",
  svg: "image/svg+xml",
  ico: "image/x-icon",
  webp: "image/webp",
  woff: "font/woff",
  woff2: "font/woff2",
  ttf: "font/ttf",
  txt: "text/plain; charset=utf-8",
  html: "text/html; charset=utf-8",
  webmanifest: "application/manifest+json",
};

async function arquivoEstatico(request, env) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const caminho = decodeURIComponent(new URL(request.url).pathname).replace(/^\/+/, "");
  if (!caminho || caminho.startsWith("api/")) return null;
  const corpo = await env.ARQUIVOS.get(caminho, "arrayBuffer");
  if (!corpo) return null;
  const ext = caminho.split(".").pop().toLowerCase();
  const headers = new Headers({ "Content-Type": TIPOS[ext] ?? "application/octet-stream" });
  headers.set(
    "Cache-Control",
    caminho.startsWith("_next/static/") ? "public, max-age=31536000, immutable" : "public, max-age=0, must-revalidate",
  );
  return new Response(request.method === "HEAD" ? null : corpo, { headers });
}

export default {
  async fetch(request, env, ctx) {
    const estatico = await arquivoEstatico(request, env);
    if (estatico) return estatico;
    return next.fetch(request, env, ctx);
  },
};
