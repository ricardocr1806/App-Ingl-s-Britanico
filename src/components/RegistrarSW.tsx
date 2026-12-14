"use client";
import { useEffect } from "react";

const VERSAO = process.env.VERSAO_APP ?? "";

/**
 * Registra o service worker (app instalável e abre sem internet) e mantém o app
 * atualizado: ao abrir ou voltar para o app, se houver versão nova publicada, recarrega.
 */
export function RegistrarSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});

    async function conferir() {
      if (document.visibilityState !== "visible") return;
      try {
        const r = await fetch("/api/versao", { cache: "no-store" });
        if (!r.ok) return;
        const { versao } = (await r.json()) as { versao: string };
        // Recarrega uma vez por versão nova (evita laço se algo der errado).
        if (versao && VERSAO && VERSAO !== "dev" && versao !== VERSAO && sessionStorage.getItem("ingles-diogo:recarregou") !== versao) {
          sessionStorage.setItem("ingles-diogo:recarregou", versao);
          navigator.serviceWorker?.getRegistration().then((reg) => reg?.update()).catch(() => {});
          window.location.reload();
        }
      } catch {
        // sem internet: segue com a versão que tem
      }
    }
    conferir();
    document.addEventListener("visibilitychange", conferir);
    return () => document.removeEventListener("visibilitychange", conferir);
  }, []);
  return null;
}
