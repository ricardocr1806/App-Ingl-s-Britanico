"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Tema } from "@/lib/tipos";
import { marcarAulaAberta, marcarAulaDoDia, marcarTemaEstudado, useDB } from "@/lib/store";
import { chaveTema, rotuloAula } from "@/lib/treino";
import { falar } from "@/lib/voz";
import { Icone } from "@/components/Icone";
import { BotaoPrimario, BotoesOuvir, Cabecalho, Cartao, Chip, FraseAlvo, VelocidadeVoz } from "@/components/ui";

const TITULO_CURTO = (t: Tema) => t.titulo.replace(/\s*\(.*\)\s*$/, "").split(/\s+e\s+|\s*·\s*/)[0];

export function AulaTela() {
  const db = useDB();
  const params = useSearchParams();
  const router = useRouter();
  const ehHoje = params.get("hoje") === "1";
  const aula = db.aulas.find((a) => a.id === params.get("id"));
  const nInicial = Number(params.get("tema")) || aula?.temas[0]?.n || 1;
  const [n, setN] = useState(nInicial);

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

  function falarFrases() {
    if (ehHoje) marcarAulaDoDia(aula!.id, tema.n);
    else marcarTemaEstudado(aula!.id, tema.n);
    router.push(`/construir?tema=${encodeURIComponent(aula!.id)}:${tema.n}${ehHoje ? "&hoje=1" : ""}`);
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="flex flex-1 flex-col gap-2.5 px-5 pb-3 pt-5">
        <Cabecalho voltar={ehHoje ? "/" : "/aulas"} sobretitulo={aula.origem === "lls" ? rotuloAula(aula) : `Aula com ${aula.professor} · ${aula.data.slice(8, 10)}/${aula.data.slice(5, 7)}`} titulo={aula.titulo} />
        <div className="-mt-1 flex justify-end">
          <VelocidadeVoz />
        </div>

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
        <BotaoPrimario onClick={falarFrases} className="w-full">
          <Icone nome="mic" />
          Falar as frases desta parte
        </BotaoPrimario>
      </div>
    </div>
  );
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
                  {v.pron && <span className="text-xs text-sec">/{v.pron}/</span>}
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
