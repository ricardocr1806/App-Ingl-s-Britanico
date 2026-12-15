"use client";
// Revisão falada (para ouvir no carro): inglês → significado em português → próxima.
// Direto, sem explicações. O áudio das próximas frases é baixado antes, para não cortar.
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { somarTempo, useDB } from "@/lib/store";
import { aulaMaisRecente, rotuloAula } from "@/lib/treino";
import { ASSUNTOS, aulasEmOrdem, catalogo, filtrar, filtroDeParams, TIPOS, type TipoItem } from "@/lib/catalogo";
import { falar, falarPt, pararFala, prepararIngles } from "@/lib/voz";
import { Icone } from "@/components/Icone";
import { Chip, NavInferior, Pronuncia, useCronometro, VelocidadeVoz } from "@/components/ui";

interface Passo {
  en: string;
  pt: string;
  pron?: string;
  parte: string;
}

const PAUSA_EN_PT = 350; // entre o inglês e o português
const PAUSA_PROXIMA = 650; // antes da próxima frase
const ADIANTAR = 4; // quantas frases baixar antes

function esperar(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export function Ouvir() {
  const db = useDB();
  const params = useSearchParams();
  const aulas = aulasEmOrdem(db.aulas);
  // O filtro pode vir da trilha (aula, parte, assunto, tipo).
  const [inicio] = useState(() => filtroDeParams(params));
  const [modo, setModo] = useState<"aula" | "assunto">(inicio.assunto || (inicio.tipo && !inicio.aula) ? "assunto" : "aula");
  const [aulaId, setAulaId] = useState(() => inicio.aula ?? aulaMaisRecente(db)?.id ?? aulas[0]?.id);
  const aula = aulas.find((a) => a.id === aulaId) ?? aulas[0];
  const [temaN, setTemaN] = useState<number | null>(inicio.tema ?? null);
  const [assunto, setAssunto] = useState(inicio.assunto ?? ASSUNTOS[0].id);
  const [tipo, setTipo] = useState<TipoItem | undefined>(inicio.tipo);
  const todos = useMemo(() => catalogo(db), [db]);
  const passos: Passo[] = useMemo(
    () =>
      filtrar(todos, modo === "aula" ? { aula: aula?.id, tema: temaN ?? undefined, tipo } : { assunto, tipo }).map((it) => ({
        en: it.en,
        pt: it.pt,
        pron: it.pron,
        parte: it.rotulo,
      })),
    [todos, modo, aula, temaN, assunto, tipo],
  );

  const [i, setI] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [mostrarPt, setMostrarPt] = useState(false);
  const vez = useRef(0); // cada "play" ganha um número; mudar o número para o anterior
  const trava = useRef<{ release: () => Promise<void> } | null>(null);
  useCronometro(somarTempo);

  // Já baixa o começo da aula escolhida.
  useEffect(() => {
    prepararIngles(passos.slice(0, ADIANTAR).map((p) => p.en));
  }, [passos]);

  // Mantém a tela acesa enquanto toca (se a tela apagar, o celular pode parar a voz).
  useEffect(() => {
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    if (tocando && wl) {
      wl.request("screen").then((t) => (trava.current = t)).catch(() => {});
    }
    return () => {
      trava.current?.release().catch(() => {});
      trava.current = null;
    };
  }, [tocando]);

  // Para tudo ao sair da tela.
  useEffect(() => {
    const atual = vez;
    return () => {
      atual.current++;
      pararFala();
    };
  }, []);

  async function tocar(desde: number) {
    const minha = ++vez.current;
    const ativa = () => vez.current === minha;
    setTocando(true);
    for (let k = desde; k < passos.length; k++) {
      if (!ativa()) return;
      const p = passos[k];
      prepararIngles(passos.slice(k, k + ADIANTAR).map((x) => x.en));
      setI(k);
      setMostrarPt(false);
      await falar(p.en);
      if (!ativa()) return;
      await esperar(PAUSA_EN_PT);
      if (!ativa()) return;
      setMostrarPt(true);
      await falarPt(p.pt);
      if (!ativa()) return;
      await esperar(PAUSA_PROXIMA);
    }
    if (ativa()) {
      setTocando(false);
      setI(0);
      setMostrarPt(false);
    }
  }

  function pausar() {
    vez.current++;
    pararFala();
    setTocando(false);
  }

  function irPara(k: number) {
    const alvo = Math.max(0, Math.min(passos.length - 1, k));
    setI(alvo);
    setMostrarPt(false);
    if (tocando) tocar(alvo);
  }

  function trocar(fn: () => void) {
    pausar();
    fn();
    setI(0);
    setMostrarPt(false);
  }

  const atual = passos[i];

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="flex flex-1 flex-col gap-3.5 px-5 pb-4 pt-6" style={{ paddingTop: "max(24px, env(safe-area-inset-top))" }}>
        <div className="flex items-end justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-sec">Inglês e o significado, sem parar</span>
            <h1 className="font-titulo text-2xl font-bold">Revisão falada</h1>
          </div>
          <VelocidadeVoz />
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-trilho p-1" role="tablist">
          {(["aula", "assunto"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={modo === m}
              onClick={() => trocar(() => setModo(m))}
              className={`h-10 rounded-xl text-sm font-semibold ${modo === m ? "bg-superficie text-tinta shadow-sm" : "text-sec"}`}
            >
              {m === "aula" ? "Por aula" : "Por assunto"}
            </button>
          ))}
        </div>

        {modo === "assunto" && (
          <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-0.5 [&>button]:shrink-0 [&>button]:whitespace-nowrap">
            {ASSUNTOS.filter((a) => filtrar(todos, { assunto: a.id }).length).map((a) => (
              <Chip key={a.id} ativo={a.id === assunto} onClick={() => trocar(() => setAssunto(a.id))}>
                {a.nome}
              </Chip>
            ))}
          </div>
        )}

        {modo === "aula" && aulas.length > 1 && (
          <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-0.5 [&>button]:shrink-0 [&>button]:whitespace-nowrap">
            {aulas.map((a) => (
              <Chip key={a.id} ativo={a.id === aula?.id} onClick={() => trocar(() => { setAulaId(a.id); setTemaN(null); })}>
                {rotuloAula(a, aulas)}
              </Chip>
            ))}
          </div>
        )}
        {modo === "aula" && aula && aula.temas.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            <Chip ativo={temaN === null} onClick={() => trocar(() => setTemaN(null))}>
              Aula inteira
            </Chip>
            {aula.temas.map((t) => (
              <Chip key={t.n} ativo={temaN === t.n} onClick={() => trocar(() => setTemaN(t.n))}>
                Parte {t.n}
              </Chip>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          <Chip ativo={!tipo} onClick={() => trocar(() => setTipo(undefined))}>
            Tudo
          </Chip>
          {TIPOS.map((t) => (
            <Chip key={t.id} ativo={tipo === t.id} onClick={() => trocar(() => setTipo(t.id))}>
              Só {t.plural.toLowerCase()}
            </Chip>
          ))}
        </div>

        <section className="flex min-h-[220px] flex-col justify-center gap-3 rounded-3xl bg-tinta px-6 py-7 text-white">
          {atual ? (
            <>
              <span className="rotulo-caps text-sobre-navy">{atual.parte}</span>
              <span className="font-titulo text-[28px] font-bold leading-tight" lang="en-GB">
                {atual.en}
              </span>
              <Pronuncia texto={atual.pron} claro />
              <span className={`text-[19px] leading-snug text-sobre-navy transition-opacity ${mostrarPt ? "opacity-100" : "opacity-0"}`}>{atual.pt}</span>
            </>
          ) : (
            <span className="text-sobre-navy">Nada para ouvir com essa escolha. Troque o tipo ou a aula.</span>
          )}
          <span className="text-xs text-sobre-navy">
            {passos.length ? i + 1 : 0} de {passos.length}
          </span>
        </section>

        <div className="flex items-center justify-center gap-5">
          <button type="button" onClick={() => irPara(i - 1)} aria-label="Anterior" className="flex h-16 w-16 items-center justify-center rounded-full border border-borda bg-superficie">
            <Icone nome="voltar" tamanho={26} />
          </button>
          <button
            type="button"
            onClick={() => (tocando ? pausar() : tocar(i))}
            disabled={!passos.length}
            aria-label={tocando ? "Pausar" : "Começar"}
            className="flex h-24 w-24 items-center justify-center rounded-full bg-acento text-white disabled:opacity-40"
          >
            <Icone nome={tocando ? "pause" : "play"} tamanho={40} />
          </button>
          <button type="button" onClick={() => irPara(i + 1)} aria-label="Próxima" className="flex h-16 w-16 items-center justify-center rounded-full border border-borda bg-superficie">
            <Icone nome="avancar" tamanho={26} />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-sec">Toque no play e deixe o celular no suporte, com a tela ligada.</p>
      </main>
      <NavInferior ativa="ouvir" />
    </div>
  );
}
