"use client";
import Link from "next/link";
import { useState } from "react";
import { useDB } from "@/lib/store";
import { BLOCOS, nomeBloco } from "@/lib/conteudo";
import { blocoAtual, idDialogo, progressoBloco } from "@/lib/treino";
import { Icone, type NomeIcone } from "@/components/Icone";
import { Tela } from "@/components/ui";

export function Falar() {
  const db = useDB();
  const atual = blocoAtual(db);
  const [id, setId] = useState(atual.id);
  const bloco = BLOCOS.find((b) => b.id === id)!;
  const prog = progressoBloco(db, bloco);

  return (
    <Tela aba="falar">
      <div className="flex flex-col gap-1">
        <span className="text-[13px] text-sec">Método CIC · Construir, Interagir, Conversar</span>
        <h1 className="font-titulo text-[26px] font-bold">Falar</h1>
      </div>

      <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1" role="tablist" aria-label="Blocos da mentoria">
        {BLOCOS.map((b) => {
          const p = progressoBloco(db, b);
          const ativo = b.id === id;
          return (
            <button
              key={b.id}
              type="button"
              role="tab"
              aria-selected={ativo}
              onClick={() => setId(b.id)}
              className={`h-9 shrink-0 rounded-full px-3 text-xs font-semibold ${
                ativo ? "bg-tinta text-white" : p.completo ? "bg-ok-suave text-ok" : b.id === atual.id ? "border border-acento bg-superficie text-acento" : "border border-borda bg-superficie"
              }`}
            >
              {String(b.id).padStart(2, "0")}
            </button>
          );
        })}
      </div>

      <section className="flex flex-col gap-1 rounded-[20px] bg-superficie p-[18px]">
        <div className="flex items-baseline justify-between pb-1.5">
          <h2 className="font-titulo text-lg font-bold">
            {nomeBloco(bloco.id)} · {bloco.titulo}
          </h2>
          {bloco.id === atual.id && <span className="text-xs font-semibold text-acento">Atual</span>}
        </div>
        <Modo
          href={`/construir?bloco=${bloco.id}`}
          icone="mic"
          titulo="C · Construir"
          pergunta="Como fica em inglês o que eu penso em português?"
          valor={prog.construir}
          total={bloco.construir.length}
        />
        <Modo
          href={`/interagir?bloco=${bloco.id}`}
          icone="som"
          titulo="I · Interagir"
          pergunta="Entendo a pergunta e sei responder?"
          valor={prog.interagir}
          total={bloco.interagir.length}
        />
        <Modo
          href={`/conversar?bloco=${bloco.id}`}
          icone="conversa"
          titulo="C · Conversar"
          pergunta="Consigo manter uma conversa?"
          valor={prog.conversar}
          total={bloco.conversar.length}
        />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-sec">Diálogos do bloco</h2>
        {bloco.conversar.map((d, i) => {
          const feito = db.progresso.dialogosFeitos.includes(idDialogo(bloco.id, i));
          return (
            <Link key={i} href={`/conversar?bloco=${bloco.id}&d=${i}`} className="flex items-center gap-3 rounded-2xl bg-superficie px-3.5 py-3">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${feito ? "bg-ok-suave text-ok" : "bg-navy-suave"}`}>
                <Icone nome={feito ? "check" : "conversa"} tamanho={18} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[15px] font-semibold">{d.titulo}</span>
                <span className="truncate text-xs text-sec" lang="en-GB">
                  {d.falas[0].quem}: {d.falas[0].en}
                </span>
              </span>
              <Icone nome="avancar" tamanho={18} className="text-sec" />
            </Link>
          );
        })}
      </section>
    </Tela>
  );
}

function Modo({ href, icone, titulo, pergunta, valor, total }: { href: string; icone: NomeIcone; titulo: string; pergunta: string; valor: number; total: number }) {
  return (
    <Link href={href} className="flex items-center gap-3 border-t border-borda-suave py-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-suave">
        <Icone nome={icone} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] font-semibold">{titulo}</span>
        <span className="text-[13px] leading-snug text-sec">{pergunta}</span>
      </span>
      <span className="shrink-0 text-xs font-semibold text-sec">
        {valor}/{total}
      </span>
    </Link>
  );
}
