"use client";
import Link from "next/link";
import { useDB } from "@/lib/store";
import { ALUNO } from "@/lib/conteudo";
import { dataPorExtenso, hoje, saudacao } from "@/lib/datas";
import { blocoAtual, expressaoDoDia, progressoBloco, sequenciaDias, treinoDeHoje, type PassoTreino } from "@/lib/treino";
import { nomeBloco } from "@/lib/conteudo";
import { Icone, type NomeIcone } from "@/components/Icone";
import { BarraFina, BotoesOuvir, Tela } from "@/components/ui";
import { aulasEmOrdem, catalogo, filtrar, fracaoTrilha, progressoTrilha } from "@/lib/catalogo";
import { rotuloAula } from "@/lib/treino";

const ICONES: Record<PassoTreino["chave"], NomeIcone> = {
  revisar: "revisar",
  aula: "livro",
  construir: "mic",
  conversar: "conversa",
};

export function Hoje() {
  const db = useDB();
  const agora = new Date();
  const dia = hoje(agora);
  const s = saudacao(agora);
  const passos = treinoDeHoje(db, dia);
  const feitos = passos.filter((p) => p.feito).length;
  const proximo = passos.find((p) => !p.feito);
  const seq = sequenciaDias(db, dia);
  const bloco = blocoAtual(db);
  const prog = progressoBloco(db, bloco);
  const expr = expressaoDoDia(db, agora);
  const minutos = Math.round((db.dias[dia]?.segundos ?? 0) / 60);
  const itens = catalogo(db);
  const minhasAulas = aulasEmOrdem(db.aulas).filter((a) => a.origem !== "lls");

  return (
    <Tela aba="hoje">
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] text-sec">{dataPorExtenso(agora)}</span>
          <h1 className="font-titulo text-[26px] font-bold leading-tight" lang="en-GB">
            {s.en}, {ALUNO.nome}
          </h1>
          <span className="text-[13px] text-sec">
            {s.pt}, {ALUNO.nome}
          </span>
        </div>
        <div
          className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-superficie px-3 py-2 text-[13px] font-semibold text-acento"
          title="Dias seguidos estudando"
        >
          <Icone nome="chama" tamanho={16} />
          <span>
            {seq} {seq === 1 ? "dia" : "dias"}
          </span>
        </div>
      </div>

      <section className="flex flex-col gap-1 rounded-[20px] bg-superficie p-[18px]">
        <div className="flex items-baseline justify-between pb-1.5">
          <h2 className="font-titulo text-lg font-bold">Treino de hoje</h2>
          <span className="text-xs text-sec">
            {feitos === passos.length ? `Concluído${minutos ? ` · ${minutos} min` : ""}` : `~20 min · ${feitos} de ${passos.length}`}
          </span>
        </div>
        {passos.map((p) => {
          const atual = p === proximo;
          return (
            <Link key={p.chave} href={p.href} className="flex items-center gap-3 border-t border-borda-suave py-2.5">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  p.feito ? "bg-ok-suave text-ok" : atual ? "bg-tinta text-white" : "bg-navy-suave text-tinta"
                }`}
              >
                <Icone nome={p.feito ? "check" : ICONES[p.chave]} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[15px] font-semibold">{p.titulo}</span>
                <span className="truncate text-[13px] text-sec">{p.detalhe}</span>
              </span>
              <span className={`shrink-0 text-xs ${atual ? "font-semibold text-acento" : p.feito ? "text-ok" : "text-sec"}`}>
                {p.feito ? "Feito" : atual ? "Agora" : "5 min"}
              </span>
            </Link>
          );
        })}
      </section>

      <section className="flex flex-col gap-1 rounded-[20px] bg-superficie p-[18px]">
        <div className="flex items-baseline justify-between pb-1.5">
          <h2 className="font-titulo text-lg font-bold">Minhas aulas</h2>
          <Link href="/aulas" className="text-xs font-semibold text-sec">
            Ver todas
          </Link>
        </div>
        {minhasAulas.map((a) => {
          const fr = fracaoTrilha(progressoTrilha(db, filtrar(itens, { aula: a.id })));
          return (
            <Link key={a.id} href={`/aula?id=${encodeURIComponent(a.id)}&ver=praticar`} className="flex flex-col gap-1 border-t border-borda-suave py-2.5">
              <span className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate text-[15px] font-semibold">
                  <span className="text-acento">{rotuloAula(a, db.aulas).split(" · ")[0]}</span> · {a.titulo}
                </span>
                <span className="shrink-0 text-xs text-sec">{Math.round(fr * 100)}%</span>
              </span>
              <BarraFina fracao={fr} />
            </Link>
          );
        })}
      </section>

      <Link href="/falar" className="flex flex-col gap-3 rounded-[20px] bg-superficie p-[18px]">
        <div className="flex items-baseline justify-between">
          <h2 className="font-titulo text-base font-bold">
            {nomeBloco(bloco.id)} · {bloco.titulo}
          </h2>
          <span className="text-xs text-sec">Método CIC</span>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          <Barra rotulo="Construir" valor={prog.construir} total={bloco.construir.length} sufixo="frases" />
          <Barra rotulo="Interagir" valor={prog.interagir} total={bloco.interagir.length} />
          <Barra rotulo="Conversar" valor={prog.conversar} total={bloco.conversar.length} />
        </div>
      </Link>

      <section className="flex flex-col gap-1.5 rounded-[20px] bg-tinta p-[18px] text-white">
        <span className="rotulo-caps text-sobre-navy">Expressão do dia</span>
        <div className="flex flex-wrap items-baseline gap-2.5">
          <span className="font-titulo text-2xl font-bold" lang="en-GB">
            {expr.en}
          </span>
          {expr.pron && <span className="text-[13px] text-sobre-navy">/{expr.pron}/</span>}
        </div>
        <span className="text-sm" lang="en-GB">
          {expr.frase_en}
        </span>
        <span className="text-[13px] text-sobre-navy">{expr.frase_pt}</span>
        {expr.frase_pron && <span className="text-xs text-sobre-navy/80">{expr.frase_pron}</span>}
        <div className="pt-1.5 [&_button]:border-navy-medio [&_button]:bg-navy-medio [&_button]:text-white">
          <BotoesOuvir texto={expr.frase_en} compacto />
        </div>
      </section>
    </Tela>
  );
}

function Barra({ rotulo, valor, total, sufixo }: { rotulo: string; valor: number; total: number; sufixo?: string }) {
  const pct = total ? Math.round((valor / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold">{rotulo}</span>
      <div className="h-1.5 rounded-full bg-borda-suave">
        <div className="h-1.5 rounded-full bg-tinta" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-sec">
        {valor} de {total}
        {sufixo ? ` ${sufixo}` : ""}
      </span>
    </div>
  );
}
