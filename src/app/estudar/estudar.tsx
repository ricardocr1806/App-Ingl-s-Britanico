"use client";
// Assuntos: estudar um assunto de cada vez (só modais, só verbos…) e/ou um tipo
// (só palavras, só frases, só diálogos), sempre na trilha crescente.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useDB } from "@/lib/store";
import {
  ASSUNTOS,
  catalogo,
  descreverFiltro,
  filtrar,
  filtroDeParams,
  fracaoTrilha,
  nomeAssunto,
  paramsDeFiltro,
  progressoTrilha,
  TIPOS,
  type Filtro,
} from "@/lib/catalogo";
import { Icone } from "@/components/Icone";
import { ListaItens, Trilha } from "@/components/Trilha";
import { BarraFina as Barra, Tela, VelocidadeVoz } from "@/components/ui";

export function Estudar() {
  const db = useDB();
  const params = useSearchParams();
  const filtro = filtroDeParams(params);
  const todos = catalogo(db);
  const escolhido = Boolean(filtro.assunto || filtro.tipo);

  if (!escolhido) {
    return (
      <Tela aba="estudar">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] text-sec">Um assunto de cada vez, do mais fácil para o mais difícil</span>
          <h1 className="font-titulo text-[26px] font-bold">Assuntos</h1>
        </div>

        <h2 className="px-1 pt-1 text-xs font-semibold uppercase tracking-wide text-sec">Só um tipo</h2>
        <div className="grid grid-cols-3 gap-2">
          {TIPOS.map((t) => {
            const itens = filtrar(todos, { tipo: t.id });
            return (
              <Link key={t.id} href={`/estudar${paramsDeFiltro({ tipo: t.id })}`} className="flex flex-col gap-0.5 rounded-2xl bg-superficie px-3 py-3">
                <span className="text-[15px] font-semibold">{t.plural}</span>
                <span className="text-xs text-sec">{itens.length}</span>
                <Barra fracao={fracaoTrilha(progressoTrilha(db, itens))} />
              </Link>
            );
          })}
        </div>

        <h2 className="px-1 pt-2 text-xs font-semibold uppercase tracking-wide text-sec">Só um assunto</h2>
        <div className="flex flex-col gap-2">
          {ASSUNTOS.map((a) => {
            const itens = filtrar(todos, { assunto: a.id });
            if (!itens.length) return null;
            const fr = fracaoTrilha(progressoTrilha(db, itens));
            return (
              <Link key={a.id} href={`/estudar${paramsDeFiltro({ assunto: a.id })}`} className="flex items-center gap-3 rounded-2xl bg-superficie px-3.5 py-3">
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-[15px] font-semibold">{a.nome}</span>
                    <span className="shrink-0 text-xs text-sec">{Math.round(fr * 100)}%</span>
                  </span>
                  <span className="truncate text-xs text-sec" lang="en-GB">
                    {a.exemplo}
                  </span>
                  <Barra fracao={fr} />
                </span>
                <Icone nome="avancar" tamanho={18} className="text-sec" />
              </Link>
            );
          })}
        </div>
      </Tela>
    );
  }

  const itens = filtrar(todos, filtro);
  const volta = `/estudar${paramsDeFiltro(filtro)}`;
  const comAssunto = (f: Filtro) => `/estudar${paramsDeFiltro(f)}`;

  return (
    <Tela aba="estudar">
      <div className="flex items-center gap-3">
        <Link href="/estudar" aria-label="Voltar para os assuntos" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-superficie">
          <Icone nome="voltar" />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-xs text-sec">Assuntos</span>
          <h1 className="font-titulo text-[22px] font-bold leading-tight">{descreverFiltro(db, filtro)}</h1>
        </div>
      </div>
      <div className="-my-1 flex justify-end">
        <VelocidadeVoz />
      </div>

      <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-0.5">
        <ChipLink ativo={!filtro.assunto} href={comAssunto({ ...filtro, assunto: undefined })}>
          Todos os assuntos
        </ChipLink>
        {ASSUNTOS.filter((a) => filtrar(todos, { assunto: a.id }).length).map((a) => (
          <ChipLink key={a.id} ativo={filtro.assunto === a.id} href={comAssunto({ ...filtro, assunto: a.id })}>
            {a.nome}
          </ChipLink>
        ))}
      </div>
      <div className="flex gap-1.5">
        <ChipLink ativo={!filtro.tipo} href={comAssunto({ ...filtro, tipo: undefined })}>
          Tudo
        </ChipLink>
        {TIPOS.map((t) => {
          const qtd = filtrar(todos, { ...filtro, tipo: t.id }).length;
          if (!qtd) return null;
          return (
            <ChipLink key={t.id} ativo={filtro.tipo === t.id} href={comAssunto({ ...filtro, tipo: t.id })}>
              {t.plural} · {qtd}
            </ChipLink>
          );
        })}
      </div>

      <Trilha db={db} itens={itens} filtro={filtro} volta={volta} titulo={filtro.assunto ? nomeAssunto(filtro.assunto) : "Trilha"} />

      <h2 className="px-1 pt-1 text-xs font-semibold uppercase tracking-wide text-sec">Do mais fácil para o mais difícil</h2>
      <ListaItens db={db} itens={itens} />
    </Tela>
  );
}

function ChipLink({ ativo, href, children }: { ativo: boolean; href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      replace
      scroll={false}
      aria-current={ativo ? "true" : undefined}
      className={`min-h-8 shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs ${ativo ? "bg-tinta font-semibold text-white" : "border border-borda bg-superficie text-tinta"}`}
    >
      {children}
    </Link>
  );
}

