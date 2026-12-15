"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { exportarBackup, importarBackup, recomecar, useDB } from "@/lib/store";
import { BLOCOS } from "@/lib/conteudo";
import { hoje } from "@/lib/datas";
import { blocoAtual, chaveTema, rotuloAula } from "@/lib/treino";
import { aulasEmOrdem, catalogo, filtrar, fracaoTrilha, progressoTrilha } from "@/lib/catalogo";
import { nomeBloco } from "@/lib/conteudo";
import { Icone } from "@/components/Icone";
import { BarraFina, Tela } from "@/components/ui";
import type { Aula } from "@/lib/tipos";

function curto(en: string) {
  return en.length <= 22;
}

export function Aulas() {
  const db = useDB();
  const aulas = aulasEmOrdem(db.aulas);
  const itens = catalogo(db);
  const doProfessor = aulas.filter((a) => a.origem !== "lls");
  const lls = aulas.filter((a) => a.origem === "lls");
  const bloco = blocoAtual(db);
  const dificeis = db.cartoes.filter((c) => c.estado === "dificil" && curto(c.verso_en) && c.origem !== "erro");
  const fixadas = db.cartoes.filter((c) => c.estado === "fixado" && curto(c.verso_en));
  const aprendendo = db.cartoes.filter((c) => c.estado === "aprendendo").length;
  const novos = db.cartoes.filter((c) => c.estado === "novo").length;
  const totalFrases = BLOCOS.reduce((s, b) => s + b.construir.length, 0);
  const totalPerguntas = BLOCOS.reduce((s, b) => s + b.interagir.length, 0);
  const totalDialogos = BLOCOS.reduce((s, b) => s + b.conversar.length, 0);

  return (
    <Tela aba="aulas">
      <div className="flex flex-col gap-1">
        <span className="text-[13px] text-sec">Aula por aula, na ordem em que você estudou</span>
        <h1 className="font-titulo text-[26px] font-bold">Minhas aulas</h1>
      </div>


      <h2 className="px-1 pt-1 text-xs font-semibold uppercase tracking-wide text-sec">Aulas com o Diogo</h2>
      <div className="flex flex-col gap-2">
        {doProfessor.map((a) => (
          <LinhaAula key={a.id} aula={a} rotulo={rotuloAula(a, db.aulas)} fracao={fracaoTrilha(progressoTrilha(db, filtrar(itens, { aula: a.id })))} estudados={a.temas.filter((t) => db.progresso.temasEstudados.includes(chaveTema(a.id, t.n))).length} nova={!db.progresso.aulasAbertas.includes(a.id)} />
        ))}
      </div>

      <h2 className="px-1 pt-1 text-xs font-semibold uppercase tracking-wide text-sec">Outras aulas</h2>
      <div className="flex flex-col gap-2">
        {lls.map((a) => (
          <LinhaAula key={a.id} aula={a} rotulo="LLS English Academy" fracao={fracaoTrilha(progressoTrilha(db, filtrar(itens, { aula: a.id })))} nova={!db.progresso.aulasAbertas.includes(a.id)} />
        ))}
        <Link href="/falar" className="flex items-center gap-3 rounded-2xl bg-superficie px-3.5 py-3">
          <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
            <span className="text-xs text-sec">Mentoria Diogo · Método CIC</span>
            <span className="text-[15px] font-semibold">Blocos 01 a {String(BLOCOS.length).padStart(2, "0")}</span>
            <span className="text-xs text-sec">
              {totalFrases} frases · {totalPerguntas} perguntas · {totalDialogos} diálogos
            </span>
          </span>
          <span className="shrink-0 text-xs text-sec">{nomeBloco(bloco.id)}</span>
        </Link>
      </div>

      <Link href="/aulas/nova" className="flex items-center gap-3.5 rounded-[20px] border-2 border-dashed border-tracejado bg-superficie p-4 text-left">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-acento text-white">
          <Icone nome="mais" tamanho={24} />
        </span>
        <span className="flex flex-col gap-[3px]">
          <span className="text-base font-semibold">Adicionar aula</span>
          <span className="text-[13px] leading-snug text-sec">Foto, PDF ou print da aula. Vira frases, cartões de revisão e diálogo.</span>
        </span>
      </Link>

      <section className="flex flex-col gap-2.5 rounded-[20px] bg-tinta p-4 text-white">
        <span className="rotulo-caps text-sobre-navy">Meu vocabulário</span>
        <Grupo titulo="Ainda difíceis" itens={dificeis.map((c) => c.verso_en)} cor="bg-acento" vazio="Nenhuma no momento." />
        <Grupo titulo="Já fixadas" itens={fixadas.map((c) => c.verso_en)} cor="bg-navy-medio" vazio="Ainda nenhuma." />
        <span className="text-xs text-sobre-navy">
          {aprendendo} aprendendo · {novos} ainda não vistas · {db.cartoes.length} cartões no total
        </span>
      </section>

      <Backup />
    </Tela>
  );
}

function LinhaAula({ aula, rotulo, fracao, estudados, nova }: { aula: Aula; rotulo: string; fracao: number; estudados?: number; nova: boolean }) {
  const temas = aula.temas.length;
  return (
    <Link href={`/aula?id=${encodeURIComponent(aula.id)}`} className="flex items-center gap-3 rounded-2xl bg-superficie px-3.5 py-3">
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-semibold text-acento">{rotulo}</span>
          <span className="shrink-0 text-xs text-sec">{Math.round(fracao * 100)}%</span>
        </span>
        <span className="text-[15px] font-semibold leading-snug">{aula.titulo}</span>
        <span className="truncate text-xs text-sec">
          {temas} {temas === 1 ? "parte" : "partes"}
          {estudados ? ` · ${estudados} estudadas` : ""}
        </span>
        <BarraFina fracao={fracao} />
      </span>
      {nova ? (
        <span className="shrink-0 rounded-full bg-acento-suave px-2 py-1 text-[11px] font-semibold text-acento-escuro">Nova</span>
      ) : (
        <Icone nome="avancar" tamanho={18} className="shrink-0 text-sec" />
      )}
    </Link>
  );
}

function Grupo({ titulo, itens, cor, vazio }: { titulo: string; itens: string[]; cor: string; vazio: string }) {
  const [todos, setTodos] = useState(false);
  const mostrar = todos ? itens : itens.slice(0, 12);
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] text-sobre-navy">{titulo}</span>
      {itens.length ? (
        <div className="flex flex-wrap gap-1.5">
          {mostrar.map((t) => (
            <span key={t} className={`rounded-full px-2.5 py-[5px] text-[13px] ${cor}`} lang="en-GB">
              {t}
            </span>
          ))}
          {itens.length > mostrar.length && (
            <button type="button" onClick={() => setTodos(true)} className="rounded-full px-2.5 py-[5px] text-[13px] text-sobre-navy underline">
              +{itens.length - mostrar.length}
            </button>
          )}
        </div>
      ) : (
        <span className="text-[13px] text-sobre-navy/70">{vazio}</span>
      )}
    </div>
  );
}

function Backup() {
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);

  function baixar() {
    const blob = new Blob([exportarBackup()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ingles-diogo-backup-${hoje()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg("Backup baixado.");
  }

  async function restaurar(f: File) {
    try {
      importarBackup(await f.text());
      setMsg("Backup restaurado.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Não consegui ler o arquivo.");
    }
  }

  return (
    <details className="rounded-[20px] bg-superficie p-4 text-sm">
      <summary className="cursor-pointer font-semibold">Backup e dados</summary>
      <p className="mt-2 text-[13px] leading-relaxed text-sec">
        Seu progresso fica salvo neste aparelho. Baixe um backup de vez em quando para não perder nada, ou para levar para outro celular.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={baixar} className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-borda font-semibold">
          <Icone nome="download" tamanho={16} /> Baixar
        </button>
        <button type="button" onClick={() => input.current?.click()} className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-borda font-semibold">
          <Icone nome="upload" tamanho={16} /> Restaurar
        </button>
      </div>
      <input ref={input} type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && restaurar(e.target.files[0])} />
      <button
        type="button"
        onClick={() => {
          if (confirm("Apagar todo o progresso e recomeçar do zero? Baixe um backup antes.")) {
            recomecar();
            setMsg("Progresso apagado.");
          }
        }}
        className="mt-2 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl text-[13px] font-semibold text-acento"
      >
        <Icone nome="lixeira" tamanho={16} /> Recomeçar do zero
      </button>
      {msg && <p className="mt-1 text-center text-[13px] text-sec">{msg}</p>}
    </details>
  );
}
