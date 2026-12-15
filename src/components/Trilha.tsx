"use client";
// Trilha crescente de um conjunto (aula, parte, assunto, tipo):
// entender → repetir → falar, com o progresso de cada etapa e o botão "Continuar".
import Link from "next/link";
import { useMemo, useState } from "react";
import type { DB } from "@/lib/tipos";
import { ETAPAS, dominado, fracaoTrilha, paramsDeFiltro, progressoTrilha, proximaSessao, type Filtro, type ItemEstudo } from "@/lib/catalogo";
import { falar } from "@/lib/voz";
import { Icone } from "./Icone";
import { BotaoPrimario, Cartao } from "./ui";

function nomeItens(itens: ItemEstudo[], n: number): string {
  const tipos = new Set(itens.map((i) => i.tipo));
  if (tipos.size === 1) {
    const t = [...tipos][0];
    if (t === "palavra") return n === 1 ? "palavra" : "palavras";
    if (t === "dialogo") return n === 1 ? "fala de diálogo" : "falas de diálogo";
    return n === 1 ? "frase" : "frases";
  }
  return n === 1 ? "item" : "itens";
}

export function Trilha({ db, itens, filtro, volta, titulo }: { db: DB; itens: ItemEstudo[]; filtro: Filtro; volta: string; titulo?: string }) {
  const p = progressoTrilha(db, itens);
  const prox = proximaSessao(db, itens, "auto");
  const pct = Math.round(fracaoTrilha(p) * 100);
  const q = (extra: Record<string, string | undefined> = {}) => paramsDeFiltro(filtro, { volta, ...extra });

  if (!itens.length) {
    return (
      <Cartao className="gap-1">
        <span className="font-semibold">Nada aqui ainda.</span>
        <span className="text-sm text-sec">Escolha outra aula, assunto ou tipo.</span>
      </Cartao>
    );
  }

  return (
    <Cartao className="gap-3 p-[18px]">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-titulo text-lg font-bold">{titulo ?? "Trilha"}</span>
        <span className="shrink-0 text-xs font-semibold text-sec">{pct}% concluído</span>
      </div>
      <div className="flex flex-col">
        {ETAPAS.map((e, i) => {
          const v = p[e.id];
          const feito = v === p.total;
          const atual = !prox.revisao && prox.etapa === e.id;
          return (
            <Link
              key={e.id}
              href={`/praticar${q({ etapa: e.id })}`}
              className="flex items-center gap-3 border-t border-borda-suave py-2.5 first:border-0 first:pt-0"
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                  feito ? "bg-ok-suave text-ok" : atual ? "bg-tinta text-white" : "bg-navy-suave text-tinta"
                }`}
              >
                {feito ? <Icone nome="check" tamanho={18} /> : i + 1}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-[15px] font-semibold">{e.nome}</span>
                  <span className="shrink-0 text-xs text-sec">
                    {v} de {p.total}
                  </span>
                </span>
                <span className="text-xs leading-snug text-sec">{e.pergunta}</span>
                <span className="h-1.5 rounded-full bg-borda-suave">
                  <span className="block h-1.5 rounded-full bg-tinta" style={{ width: `${p.total ? (v / p.total) * 100 : 0}%` }} />
                </span>
              </span>
            </Link>
          );
        })}
      </div>
      <BotaoPrimario href={`/praticar${q()}`}>
        {prox.revisao
          ? "Treinar de novo os mais fracos"
          : `Continuar: ${ETAPAS.find((e) => e.id === prox.etapa)!.nome.toLowerCase()} ${prox.itens.length} ${nomeItens(prox.itens, prox.itens.length)}`}
      </BotaoPrimario>
      <div className="grid grid-cols-2 gap-2">
        <Link href={`/ouvir${q()}`} className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-borda text-sm font-semibold">
          <Icone nome="fone" tamanho={17} /> Ouvir
        </Link>
        <Link href={`/revisar${q()}`} className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-borda text-sm font-semibold">
          <Icone nome="revisar" tamanho={17} /> Revisar cartões
        </Link>
      </div>
    </Cartao>
  );
}

/** Lista das palavras e frases do conjunto, com pronúncia e um sinal do que já domina. */
export function ListaItens({ db, itens, limite = 12 }: { db: DB; itens: ItemEstudo[]; limite?: number }) {
  const [todos, setTodos] = useState(false);
  const mostrar = useMemo(() => (todos ? itens : itens.slice(0, limite)), [todos, itens, limite]);
  if (!itens.length) return null;
  return (
    <Cartao className="gap-0 p-0">
      {mostrar.map((it) => {
        const nivel = ETAPAS.filter((e) => dominado(db, it.id, e.id)).length;
        return (
          <button
            key={it.id}
            type="button"
            onClick={() => falar(it.en)}
            className="flex items-start gap-3 border-b border-borda-suave px-4 py-2.5 text-left last:border-0"
            aria-label={`Ouvir ${it.en}`}
          >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-[15px] font-semibold leading-snug" lang="en-GB">
                {it.en}
              </span>
              {it.pron && <span className="text-[13px] font-semibold text-acento">{it.pron}</span>}
              <span className="text-[13px] text-sec">{it.pt}</span>
            </span>
            <span className="flex shrink-0 gap-0.5 pt-1.5" aria-label={`${nivel} de 3 etapas`}>
              {[0, 1, 2].map((k) => (
                <span key={k} className={`h-2 w-2 rounded-full ${k < nivel ? "bg-ok" : "bg-borda"}`} />
              ))}
            </span>
          </button>
        );
      })}
      {itens.length > mostrar.length && (
        <button type="button" onClick={() => setTodos(true)} className="min-h-11 text-[13px] font-semibold text-sec">
          Ver todos ({itens.length})
        </button>
      )}
    </Cartao>
  );
}
