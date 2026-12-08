"use client";
import type { Avaliacao, TipoTentativa } from "./tipos";
import { avaliarLocal, iguais } from "./texto";

export interface EntradaAvaliacao {
  frase_pt: string;
  alvo_en: string;
  transcricao: string;
  alternativas?: string[];
  pergunta_en?: string;
  tipo?: TipoTentativa;
}

/**
 * Corrige a fala. Se for idêntica ao alvo, aprova sem gastar IA.
 * Se a IA não estiver disponível, usa a correção local (mais simples, mas honesta).
 */
export async function avaliar(e: EntradaAvaliacao): Promise<Avaliacao> {
  if (iguais(e.alvo_en, e.transcricao)) return avaliarLocal(e.alvo_en, e.transcricao);
  if (!(await iaDisponivelCache())) return avaliarLocal(e.alvo_en, e.transcricao);
  try {
    const r = await fetch("/api/avaliar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(e),
    });
    if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as Omit<Avaliacao, "fonte">;
    return {
      ...j,
      aviso_transcricao: j.aviso_transcricao || undefined,
      fonte: "ia",
    };
  } catch {
    return avaliarLocal(e.alvo_en, e.transcricao);
  }
}

let statusIA: Promise<boolean> | null = null;
function iaDisponivelCache(): Promise<boolean> {
  // Guarda só o "sim": se falhou, pergunta de novo na próxima vez (pode ter sido falta de rede).
  statusIA ??= iaDisponivel().then((ok) => {
    if (!ok) statusIA = null;
    return ok;
  });
  return statusIA;
}

export async function iaDisponivel(): Promise<boolean> {
  try {
    const r = await fetch("/api/status", { cache: "no-store" });
    return r.ok && Boolean((await r.json()).ia);
  } catch {
    return false;
  }
}
