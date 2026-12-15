"use client";
// Sessão de fala com correção: Falar (PT → EN), Repetir (ouve em inglês e repete)
// e Interagir (pergunta em EN → resposta).
// Uma frase por vez; a frase-alvo fica visível depois da correção.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Avaliacao, ItemFala, TipoTentativa } from "@/lib/tipos";
import { avaliar } from "@/lib/ia-cliente";
import { falar, useMicrofone, type ResultadoFala } from "@/lib/voz";
import { registrarTentativa, somarTempo } from "@/lib/store";
import { NOTA_APROVADA } from "@/lib/treino";
import {
  BarraProgresso,
  BotaoIcone,
  BotaoMicrofone,
  BotaoPrimario,
  BotaoSecundario,
  BotoesOuvir,
  Cartao,
  DigitarFrase,
  Pronuncia,
  FeedbackFala,
  FraseAlvo,
  useCronometro,
  VelocidadeVoz,
} from "./ui";
import { Icone } from "./Icone";

type Modo = "construir" | "repetir" | "interagir";

interface Resultado {
  item: ItemFala;
  nota: number | null;
  correta: boolean;
}

export function TreinoFala({
  modo,
  itens,
  voltar,
  titulo,
  aoConcluir,
  proximo,
  tipoRegistro,
}: {
  modo: Modo;
  itens: ItemFala[];
  voltar: string;
  titulo?: string;
  aoConcluir?: () => void;
  proximo?: { href: string; rotulo: string };
  /** Como a tentativa fica registrada (padrão: o próprio modo). */
  tipoRegistro?: TipoTentativa;
}) {
  const [i, setI] = useState(0);
  const [av, setAv] = useState<Avaliacao | null>(null);
  const [disse, setDisse] = useState("");
  const [corrigindo, setCorrigindo] = useState(false);
  const [dica, setDica] = useState(false);
  const [mostrarPt, setMostrarPt] = useState(false);
  const [resultados, setResultados] = useState<Resultado[]>([]);
  const [fim, setFim] = useState(false);
  const concluido = useRef(false);
  useCronometro(somarTempo);

  const item = itens[i];

  // Interagir: a pergunta é lida ao aparecer. Repetir: a frase é lida ao aparecer.
  useEffect(() => {
    const texto = modo === "interagir" ? item?.pergunta_en : modo === "repetir" ? item?.en : undefined;
    if (texto && !fim) {
      const t = setTimeout(() => falar(texto), 300);
      return () => clearTimeout(t);
    }
  }, [modo, item, fim]);
  const registro: TipoTentativa = tipoRegistro ?? (modo === "repetir" ? "repetir" : modo);

  const corrigir = useCallback(
    async (r: ResultadoFala) => {
      if (!item) return;
      setDisse(r.texto);
      setCorrigindo(true);
      const resultado = await avaliar({
        frase_pt: item.pt,
        alvo_en: item.en,
        transcricao: r.texto,
        alternativas: r.alternativas,
        pergunta_en: item.pergunta_en,
        tipo: modo === "interagir" ? "interagir" : "construir",
      });
      setCorrigindo(false);
      setAv(resultado);
      registrarTentativa(registro, item, r.texto, resultado);
      setResultados((rs) => {
        const outros = rs.filter((x) => x.item.id !== item.id);
        const anterior = rs.find((x) => x.item.id === item.id);
        const melhor = !anterior || anterior.nota === null || resultado.nota >= anterior.nota;
        return [...outros, melhor ? { item, nota: resultado.nota, correta: resultado.correta } : anterior];
      });
    },
    [item, modo, registro],
  );

  const mic = useMicrofone(corrigir);

  function repetir() {
    setAv(null);
    setDisse("");
  }

  function proxima() {
    if (!av) setResultados((rs) => (rs.some((x) => x.item.id === item.id) ? rs : [...rs, { item, nota: null, correta: false }]));
    setAv(null);
    setDisse("");
    setDica(false);
    setMostrarPt(false);
    if (i + 1 >= itens.length) {
      setFim(true);
      if (!concluido.current) {
        concluido.current = true;
        aoConcluir?.();
      }
    } else setI(i + 1);
  }

  const nome = modo === "construir" ? "Falar" : modo === "repetir" ? "Repetir" : "Interagir";

  if (!itens.length) {
    return (
      <div className="flex min-h-dvh flex-col gap-4 p-5">
        <BotaoIcone href={voltar} rotulo="Fechar" icone="fechar" />
        <Cartao className="gap-2">
          <span className="font-semibold">Nada para treinar aqui.</span>
          <span className="text-sm text-sec">Escolha outro tema ou bloco.</span>
        </Cartao>
      </div>
    );
  }

  if (fim) {
    const notas = resultados.filter((r) => r.nota !== null).map((r) => r.nota as number);
    const certas = resultados.filter((r) => r.correta && (r.nota ?? 0) >= NOTA_APROVADA).length;
    const media = notas.length ? Math.round((notas.reduce((a, b) => a + b, 0) / notas.length) * 10) / 10 : null;
    return (
      <div className="flex min-h-dvh flex-col gap-4 p-5">
        <header className="flex items-center gap-3">
          <BotaoIcone href={voltar} rotulo="Fechar" icone="fechar" />
          <h1 className="font-titulo text-[22px] font-bold">{nome} concluído</h1>
        </header>
        <Cartao className="gap-2 bg-tinta text-white">
          <span className="rotulo-caps text-sobre-navy">Sua média</span>
          <span className="font-titulo text-4xl font-bold">{media ?? "—"}<span className="text-lg text-sobre-navy"> / 10</span></span>
          <span className="text-sm text-sobre-navy">
            {certas} de {itens.length} frases certas. As que você errou voltam amanhã na revisão.
          </span>
        </Cartao>
        <Cartao className="gap-0 p-0">
          {itens.map((it) => {
            const r = resultados.find((x) => x.item.id === it.id);
            return (
              <div key={it.id} className="flex items-center gap-3 border-b border-borda-suave px-4 py-3 last:border-0">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-semibold" lang="en-GB">{it.en}</span>
                  <span className="text-xs text-sec">{it.pt}</span>
                </div>
                <span className={`text-sm font-semibold ${r?.nota == null ? "text-sec" : r.correta ? "text-ok" : "text-acento"}`}>
                  {r?.nota == null ? "pulada" : r.nota}
                </span>
              </div>
            );
          })}
        </Cartao>
        <div className="mt-auto flex flex-col gap-2.5">
          {proximo && <BotaoPrimario href={proximo.href}>{proximo.rotulo}</BotaoPrimario>}
          <BotaoSecundario
            onClick={() => {
              setI(0);
              setFim(false);
              setResultados([]);
            }}
          >
            Treinar de novo
          </BotaoSecundario>
        </div>
      </div>
    );
  }

  const rotuloMic =
    corrigindo ? "Corrigindo…" : mic.estado === "ouvindo" ? "Ouvindo… toque para terminar" : av ? "Toque para tentar de novo" : modo === "repetir" ? "Toque e repita a frase" : "Toque e fale a frase";
  const palavrasDica = item.en.split(" ");
  const textoDica = `Começa com: ${palavrasDica.slice(0, Math.min(2, palavrasDica.length - 1) || 1).join(" ")} … (${palavrasDica.length} palavras)`;

  return (
    <div className="flex min-h-dvh flex-col gap-3.5 p-5" style={{ paddingTop: "max(20px, env(safe-area-inset-top))" }}>
      <header className="flex items-center gap-3">
        <BotaoIcone href={voltar} rotulo="Fechar" icone="fechar" />
        <div className="flex flex-1 flex-col gap-1.5">
          <div className="flex justify-between text-xs">
            <span className="font-semibold">{titulo ?? nome}</span>
            <span className="text-sec">
              {i + 1} de {itens.length}
            </span>
          </div>
          <BarraProgresso valor={i + (av ? 1 : 0)} total={itens.length} />
        </div>
      </header>
      <div className="-my-1 flex justify-end">
        <VelocidadeVoz />
      </div>

      {modo === "repetir" ? (
        <Cartao className="gap-2.5 p-[18px]">
          <span className="rotulo-caps text-sec">Ouça e repita</span>
          <div className="flex items-start gap-3">
            <h1 className="flex-1 font-titulo text-[22px] font-semibold leading-snug" lang="en-GB">
              {item.en}
            </h1>
            <button type="button" onClick={() => falar(item.en)} aria-label="Ouvir a frase" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-borda">
              <Icone nome="som" tamanho={18} />
            </button>
          </div>
          <Pronuncia texto={item.pron} />
          <span className="text-sm text-sec">{item.pt}</span>
          {!av && <BotoesOuvir texto={item.en} />}
          <span className="text-[11px] text-sec">{item.rotulo}</span>
        </Cartao>
      ) : modo === "construir" ? (
        <Cartao className="gap-2.5 p-[18px]">
          <span className="rotulo-caps text-sec">Como fica em inglês?</span>
          <h1 className="font-titulo text-[22px] font-semibold leading-snug">{item.pt}</h1>
          {!av && (
            <button type="button" onClick={() => setDica((d) => !d)} className="flex min-h-8 items-center gap-1.5 self-start text-[13px] text-sec">
              <Icone nome="lampada" tamanho={15} />
              {dica ? textoDica : "Dica"}
            </button>
          )}
          <span className="text-[11px] text-sec">{item.rotulo}</span>
        </Cartao>
      ) : (
        <Cartao className="gap-2.5 p-[18px]">
          <span className="rotulo-caps text-sec">Responda em inglês</span>
          <div className="flex items-start gap-3">
            <h1 className="flex-1 font-titulo text-[22px] font-semibold leading-snug" lang="en-GB">
              {item.pergunta_en}
            </h1>
            <button type="button" onClick={() => falar(item.pergunta_en ?? "")} aria-label="Ouvir a pergunta" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-borda">
              <Icone nome="som" tamanho={18} />
            </button>
          </div>
          <button type="button" onClick={() => setMostrarPt((m) => !m)} className="self-start text-[13px] text-sec underline-offset-2 hover:underline">
            {mostrarPt ? item.pergunta_pt : "Ver a pergunta em português"}
          </button>
          <div className="rounded-xl bg-fundo px-3 py-2.5 text-sm">
            <span className="text-sec">Sua resposta: </span>
            <span className="font-semibold">{item.pt}</span>
          </div>
        </Cartao>
      )}

      <div className="flex flex-col items-center gap-2 py-1.5">
        <BotaoMicrofone estado={corrigindo ? "processando" : mic.estado} onClick={mic.alternar} rotulo="Gravar minha fala" />
        <span className="text-[13px] text-sec" aria-live="polite">{rotuloMic}</span>
        {mic.estado === "ouvindo" && mic.parcial && (
          <span className="text-center text-[15px] italic text-tinta" lang="en-GB">“{mic.parcial}”</span>
        )}
        {mic.erro && <span className="text-center text-[13px] text-acento">{mic.erro}</span>}
        {!av && !corrigindo && <DigitarFrase onEnviar={(t) => corrigir({ texto: t, alternativas: [] })} />}
      </div>

      {av && (
        <>
          <FeedbackFala av={av} disse={disse} />
          <Cartao className="aparecer gap-2.5">
            <span className="rotulo-caps text-sec">Frase-alvo</span>
            <FraseAlvo en={item.en} pt={item.pt} pron={item.pron} />
            <BotoesOuvir texto={item.en} />
          </Cartao>
        </>
      )}

      <div className="mt-auto grid grid-cols-2 gap-2.5 pt-2">
        <BotaoSecundario onClick={repetir} disabled={!av}>
          Repetir
        </BotaoSecundario>
        <BotaoPrimario onClick={proxima}>{av ? (i + 1 >= itens.length ? "Concluir" : "Próxima") : "Pular"}</BotaoPrimario>
      </div>
    </div>
  );
}
