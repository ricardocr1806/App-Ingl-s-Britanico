"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { catalogo, filtrar, fracaoTrilha, paramsDeFiltro, progressoTrilha, TIPOS, type TipoItem } from "@/lib/catalogo";
import { Trilha } from "@/components/Trilha";
import type { Tema } from "@/lib/tipos";
import { marcarAulaAberta, marcarAulaDoDia, marcarTemaEstudado, useDB } from "@/lib/store";
import { chaveTema, rotuloAula } from "@/lib/treino";
import { falar } from "@/lib/voz";
import { Icone } from "@/components/Icone";
import { BarraFina, BotaoPrimario, BotoesOuvir, Cabecalho, Cartao, Chip, FraseAlvo, VelocidadeVoz } from "@/components/ui";

const TITULO_CURTO = (t: Tema) => t.titulo.replace(/\s*\(.*\)\s*$/, "").split(/\s+e\s+|\s*·\s*/)[0];

export function AulaTela() {
  const db = useDB();
  const params = useSearchParams();
  const router = useRouter();
  const ehHoje = params.get("hoje") === "1";
  const aula = db.aulas.find((a) => a.id === params.get("id"));
  const nInicial = Number(params.get("tema")) || aula?.temas[0]?.n || 1;
  const [n, setN] = useState(nInicial);
  const praticar = params.get("ver") === "praticar";
  const tipoParam = params.get("tipo");
  const tipo = TIPOS.some((t) => t.id === tipoParam) ? (tipoParam as TipoItem) : undefined;

  useEffect(() => {
    if (aula) marcarAulaAberta(aula.id);
  }, [aula]);

  if (!aula) {
    return (
      <div className="flex min-h-dvh flex-col gap-4 p-5">
        <Cabecalho voltar="/aulas" titulo="Aula não encontrada" />
        <Cartao>Essa aula não existe mais neste aparelho.</Cartao>
      </div>
    );
  }

  const tema = aula.temas.find((t) => t.n === n) ?? aula.temas[0];
  const idx = aula.temas.indexOf(tema);
  const proximoTema = aula.temas[idx + 1];
  const estudados = db.progresso.temasEstudados;

  const base = `/aula?id=${encodeURIComponent(aula.id)}${ehHoje ? "&hoje=1" : ""}`;

  function praticarParte() {
    if (ehHoje) marcarAulaDoDia(aula!.id, tema.n);
    else marcarTemaEstudado(aula!.id, tema.n);
    const volta = `${base}&tema=${tema.n}`;
    router.push(`/praticar${paramsDeFiltro({ aula: aula!.id, tema: tema.n }, { volta, hoje: ehHoje ? 1 : undefined })}`);
  }

  const cabecalho = (
    <>
      <Cabecalho voltar={ehHoje ? "/" : "/aulas"} sobretitulo={aula.origem === "lls" ? rotuloAula(aula) : `${rotuloAula(aula, db.aulas)} · com ${aula.professor}`} titulo={aula.titulo} />
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-trilho p-1" role="tablist">
        <Link replace scroll={false} href={`${base}&tema=${tema.n}`} role="tab" aria-selected={!praticar} className={`flex h-10 items-center justify-center rounded-xl text-sm font-semibold ${!praticar ? "bg-superficie text-tinta shadow-sm" : "text-sec"}`}>
          Estudar
        </Link>
        <Link replace scroll={false} href={`${base}&ver=praticar`} role="tab" aria-selected={praticar} className={`flex h-10 items-center justify-center rounded-xl text-sm font-semibold ${praticar ? "bg-superficie text-tinta shadow-sm" : "text-sec"}`}>
          Praticar
        </Link>
      </div>
      <div className="-my-1 flex justify-end">
        <VelocidadeVoz />
      </div>
    </>
  );

  if (praticar) {
    const todos = catalogo(db);
    const daAula = filtrar(todos, { aula: aula.id });
    const itens = filtrar(daAula, { tipo });
    const volta = `${base}&ver=praticar${tipo ? `&tipo=${tipo}` : ""}`;
    return (
      <div className="flex min-h-dvh flex-col">
        <main className="flex flex-1 flex-col gap-3 px-5 pb-6 pt-5">
          {cabecalho}
          <div className="flex flex-wrap gap-1.5">
            <Link replace scroll={false} href={`${base}&ver=praticar`} className={chipCls(!tipo)}>
              Tudo · {daAula.length}
            </Link>
            {TIPOS.map((t) => {
              const qtd = filtrar(daAula, { tipo: t.id }).length;
              return qtd ? (
                <Link key={t.id} replace scroll={false} href={`${base}&ver=praticar&tipo=${t.id}`} className={chipCls(tipo === t.id)}>
                  {t.plural} · {qtd}
                </Link>
              ) : null;
            })}
          </div>
          <Trilha db={db} itens={itens} filtro={{ aula: aula.id, tipo }} volta={volta} titulo={`Trilha da ${rotuloAula(aula, db.aulas).split(" · ")[0]}`} />

          <h2 className="px-1 pt-1 text-xs font-semibold uppercase tracking-wide text-sec">Parte por parte</h2>
          <div className="flex flex-col gap-2">
            {aula.temas.map((t) => {
              const its = filtrar(daAula, { tema: t.n, tipo });
              if (!its.length) return null;
              const fr = fracaoTrilha(progressoTrilha(db, its));
              return (
                <Link
                  key={t.n}
                  href={`/praticar${paramsDeFiltro({ aula: aula.id, tema: t.n, tipo }, { volta })}`}
                  className="flex items-center gap-3 rounded-2xl bg-superficie px-3.5 py-3"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy-suave text-sm font-bold">{t.n}</span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[15px] font-semibold">{t.titulo}</span>
                      <span className="shrink-0 text-xs text-sec">{Math.round(fr * 100)}%</span>
                    </span>
                    <span className="text-xs text-sec">{its.length} {its.length === 1 ? "item" : "itens"}</span>
                    <BarraFina fracao={fr} />
                  </span>
                </Link>
              );
            })}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="flex flex-1 flex-col gap-2.5 px-5 pb-3 pt-5">
        {cabecalho}

        {aula.temas.length > 1 && (
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Temas da aula">
            {aula.temas.map((t) => (
              <Chip key={t.n} ativo={t.n === tema.n} feito={estudados.includes(chaveTema(aula.id, t.n))} onClick={() => setN(t.n)}>
                {t.n} {TITULO_CURTO(t)}
              </Chip>
            ))}
          </div>
        )}

        <TemaConteudo key={`${aula.id}-${tema.n}`} tema={tema} />

        {proximoTema && (
          <button type="button" onClick={() => setN(proximoTema.n)} className="flex min-h-11 items-center justify-center gap-1 text-[13px] font-semibold text-sec">
            Próximo tema: {TITULO_CURTO(proximoTema)} <Icone nome="avancar" tamanho={16} />
          </button>
        )}
      </main>

      <div className="sticky bottom-0 bg-fundo px-5 pb-5 pt-2" style={{ paddingBottom: "max(20px, env(safe-area-inset-bottom))" }}>
        <BotaoPrimario onClick={praticarParte} className="w-full">
          <Icone nome="mic" />
          Praticar esta parte
        </BotaoPrimario>
      </div>
    </div>
  );
}

function chipCls(ativo: boolean) {
  return `min-h-8 rounded-full px-3 py-1.5 text-xs ${ativo ? "bg-tinta font-semibold text-white" : "border border-borda bg-superficie text-tinta"}`;
}

function TemaConteudo({ tema }: { tema: Tema }) {
  const frases = tema.frases ?? [];
  const [f, setF] = useState(0);
  const frase = frases[f];

  return (
    <>
      <Cartao className="gap-1.5">
        <span className="rotulo-caps text-sec">Insight da aula</span>
        <span className="font-titulo text-[22px] font-bold leading-tight">{tema.titulo}</span>
        <span className="text-sm leading-relaxed">{tema.insight}</span>
        {(tema.vocab?.length ?? 0) > 0 && (
          <ul className="mt-1.5 flex flex-col">
            {tema.vocab!.map((v) => (
              <li key={v.en} className="flex items-center gap-2 border-t border-borda-suave py-1.5">
                <button type="button" onClick={() => falar(v.en)} className="flex min-h-9 min-w-0 flex-1 items-baseline gap-2 text-left" aria-label={`Ouvir ${v.en}`}>
                  <span className="font-semibold" lang="en-GB">{v.en}</span>
                  {v.pron && <span className="text-[13px] font-semibold text-acento">{v.pron}</span>}
                </button>
                <span className="text-right text-[13px] text-sec">{v.pt}</span>
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      {frase && (
        <Cartao className="gap-2.5">
          <div className="flex items-center justify-between">
            <span className="rotulo-caps text-sec">Frase {frases.length > 1 ? `${f + 1} de ${frases.length}` : ""}</span>
            {frases.length > 1 && (
              <div className="flex gap-1">
                <button type="button" aria-label="Frase anterior" disabled={f === 0} onClick={() => setF(f - 1)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-borda disabled:opacity-30">
                  <Icone nome="voltar" tamanho={16} />
                </button>
                <button type="button" aria-label="Próxima frase" disabled={f >= frases.length - 1} onClick={() => setF(f + 1)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-borda disabled:opacity-30">
                  <Icone nome="avancar" tamanho={16} />
                </button>
              </div>
            )}
          </div>
          <FraseAlvo en={frase.en} pt={frase.pt} pron={frase.pron} />
          <BotoesOuvir texto={frase.en} />
        </Cartao>
      )}

      {tema.completar && tema.completar.opcoes.length > 0 && <Completar tema={tema} />}

      {(tema.pratica?.length ?? 0) > 0 && (
        <Cartao className="gap-2">
          <span className="rotulo-caps text-sec">Pratique em voz alta</span>
          <ul className="flex flex-col gap-1.5 text-sm">
            {tema.pratica!.map((p) => (
              <li key={p} className="flex gap-2">
                <span className="text-acento">•</span>
                {p}
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      {(tema.correcoes?.length ?? 0) > 0 && (
        <Cartao className="gap-2">
          <span className="rotulo-caps text-sec">Correções do rascunho</span>
          {tema.correcoes!.map((c) => (
            <div key={c.original} className="flex flex-col gap-0.5 border-t border-borda-suave pt-2 text-sm first-of-type:border-0 first-of-type:pt-0">
              <span className="text-sec line-through">{c.original}</span>
              <span className="font-semibold" lang="en-GB">{c.corrigido}</span>
              <span className="text-xs text-sec">{c.porque}</span>
            </div>
          ))}
        </Cartao>
      )}
    </>
  );
}

function Completar({ tema }: { tema: Tema }) {
  const c = tema.completar!;
  const [escolha, setEscolha] = useState(0);
  const op = c.opcoes[escolha];
  const [antes, depois = ""] = c.modelo.split("___");
  const fraseEn = `${antes}${op.en}${depois}`;
  const fraseFinalPt = c.modelo_pt ? c.modelo_pt.replace("___", op.pt) : op.pt;

  return (
    <Cartao className="gap-2.5">
      <span className="rotulo-caps text-sec">Complete com a sua vida</span>
      <button type="button" onClick={() => falar(fraseEn)} className="text-left text-[17px] font-semibold" lang="en-GB" aria-label={`Ouvir: ${fraseEn}`}>
        {antes}
        <span className="border-b-2 border-acento text-acento">{op.en}</span>
        {depois}
      </button>
      <span className="text-sm text-sec">{fraseFinalPt}</span>
      <div className="grid grid-cols-2 gap-2">
        {c.opcoes.map((o, i) => (
          <button
            key={o.en}
            type="button"
            onClick={() => {
              setEscolha(i);
              falar(`${antes}${o.en}${depois}`);
            }}
            className={`min-h-11 rounded-xl px-2 text-sm font-medium ${i === escolha ? "border border-tinta bg-tinta text-white" : "border border-borda bg-superficie text-tinta"}`}
          >
            {o.en}
          </button>
        ))}
      </div>
    </Cartao>
  );
}
