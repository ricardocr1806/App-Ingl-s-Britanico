"use client";
// Revisão falada (para ouvir no carro): o app fala em português, espera o aluno
// dizer em inglês em voz alta e depois fala a resposta em inglês. Sem tocar na tela.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Aula } from "@/lib/tipos";
import { somarTempo, useDB } from "@/lib/store";
import { aulaMaisRecente, aulasOrdenadas, rotuloAula } from "@/lib/treino";
import { dataPorExtenso, deISO } from "@/lib/datas";
import { falar, falarPt, pararFala } from "@/lib/voz";
import { Icone } from "@/components/Icone";
import { Chip, NavInferior, useCronometro, VelocidadeVoz } from "@/components/ui";

interface Passo {
  pt: string;
  en?: string; // sem inglês = só um aviso (início de parte)
  parte: string;
}

const PAUSAS = [3, 5, 8];

function roteiro(aula: Aula, temaN: number | null): Passo[] {
  const passos: Passo[] = [];
  for (const t of aula.temas) {
    if (temaN !== null && t.n !== temaN) continue;
    passos.push({ pt: `Parte ${t.n}: ${t.titulo}.`, parte: t.titulo });
    for (const v of t.vocab ?? []) passos.push({ pt: v.pt, en: v.en, parte: t.titulo });
    for (const f of t.frases ?? []) passos.push({ pt: f.pt, en: f.en, parte: t.titulo });
  }
  return passos;
}

function esperar(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export function Ouvir() {
  const db = useDB();
  const aulas = aulasOrdenadas(db);
  const [aulaId, setAulaId] = useState(() => aulaMaisRecente(db)?.id ?? aulas[0]?.id);
  const aula = aulas.find((a) => a.id === aulaId) ?? aulas[0];
  const [temaN, setTemaN] = useState<number | null>(null);
  const passos = useMemo(() => (aula ? roteiro(aula, temaN) : []), [aula, temaN]);

  const [i, setI] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [mostrarEn, setMostrarEn] = useState(false);
  const [pausa, setPausa] = useState(5);
  const [repetirDevagar, setRepetirDevagar] = useState(true);
  const vez = useRef(0); // cada "play" ganha um número; mudar o número para o anterior
  const trava = useRef<{ release: () => Promise<void> } | null>(null);
  useCronometro(somarTempo);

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
  useEffect(
    () => () => {
      vez.current++;
      pararFala();
    },
    [],
  );

  async function tocar(desde: number) {
    const minha = ++vez.current;
    const ativa = () => vez.current === minha;
    setTocando(true);
    if (desde === 0 && aula) {
      await falarPt(
        `Revisão falada da aula de ${dataPorExtenso(deISO(aula.data))}. Escute em português, fale em inglês em voz alta, e depois escute a resposta.`,
      );
      if (!ativa()) return;
      await esperar(600);
    }
    for (let k = desde; k < passos.length; k++) {
      if (!ativa()) return;
      const p = passos[k];
      setI(k);
      setMostrarEn(false);
      await falarPt(p.pt);
      if (!ativa()) return;
      if (!p.en) {
        await esperar(900);
        continue;
      }
      await esperar(pausa * 1000); // tempo para o aluno falar em inglês
      if (!ativa()) return;
      setMostrarEn(true);
      await falar(p.en);
      if (!ativa()) return;
      if (repetirDevagar) {
        await esperar(700);
        if (!ativa()) return;
        await falar(p.en, true);
        if (!ativa()) return;
      }
      await esperar(1400);
    }
    if (!ativa()) return;
    await falarPt("Fim da revisão. Muito bem!");
    if (ativa()) {
      setTocando(false);
      setI(0);
      setMostrarEn(false);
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
    setMostrarEn(false);
    if (tocando) tocar(alvo === 0 ? 1 : alvo);
  }

  function trocar(fn: () => void) {
    pausar();
    fn();
    setI(0);
    setMostrarEn(false);
  }

  const atual = passos[i];
  const totalFrases = passos.filter((p) => p.en).length;
  const feitas = passos.slice(0, i).filter((p) => p.en).length;

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="flex flex-1 flex-col gap-3.5 px-5 pb-4 pt-6" style={{ paddingTop: "max(24px, env(safe-area-inset-top))" }}>
        <div className="flex items-end justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-sec">Para ouvir no carro, sem olhar a tela</span>
            <h1 className="font-titulo text-2xl font-bold">Revisão falada</h1>
          </div>
          <VelocidadeVoz />
        </div>

        {aulas.length > 1 && (
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 [&>button]:shrink-0 [&>button]:whitespace-nowrap">
            {aulas.slice(0, 4).map((a) => (
              <Chip key={a.id} ativo={a.id === aula?.id} onClick={() => trocar(() => { setAulaId(a.id); setTemaN(null); })}>
                {rotuloAula(a)}
              </Chip>
            ))}
          </div>
        )}
        {aula && aula.temas.length > 1 && (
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

        <section className="flex min-h-[220px] flex-col justify-center gap-3 rounded-3xl bg-tinta px-6 py-7 text-white">
          {atual ? (
            <>
              <span className="rotulo-caps text-sobre-navy">{atual.parte}</span>
              <span className="font-titulo text-[26px] font-bold leading-tight">{atual.pt}</span>
              {atual.en && (
                <span className={`font-titulo text-[22px] font-semibold leading-snug text-[#ffb3bf] transition-opacity ${mostrarEn ? "opacity-100" : "opacity-0"}`} lang="en-GB">
                  {atual.en}
                </span>
              )}
            </>
          ) : (
            <span className="text-sobre-navy">Nenhuma aula para revisar ainda.</span>
          )}
          <span className="text-xs text-sobre-navy">
            {feitas} de {totalFrases} frases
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

        <div className="flex flex-col gap-2 rounded-2xl bg-superficie p-4">
          <span className="text-[13px] font-semibold">Tempo para você responder</span>
          <div className="flex gap-1.5">
            {PAUSAS.map((s) => (
              <Chip key={s} ativo={pausa === s} onClick={() => setPausa(s)}>
                {s} segundos
              </Chip>
            ))}
          </div>
          <label className="mt-1 flex min-h-9 items-center gap-2 text-[13px]">
            <input type="checkbox" checked={repetirDevagar} onChange={(e) => setRepetirDevagar(e.target.checked)} className="h-4 w-4 accent-[#14213d]" />
            Repetir cada resposta bem devagar
          </label>
        </div>

        <p className="text-xs leading-relaxed text-sec">
          Toque no play antes de sair e deixe o celular no suporte: o app segue sozinho, frase por frase. Deixe a tela ligada (o app tenta
          mantê-la acesa); com a tela bloqueada, o celular pode parar a voz.
        </p>
      </main>
      <NavInferior ativa="ouvir" />
    </div>
  );
}
