"use client";
// Construir: a frase aparece em inglês (e é lida com a voz britânica);
// o aluno diz ou escreve o que ela quer dizer em português.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Avaliacao, ItemFala, TipoTentativa } from "@/lib/tipos";
import { falar, useMicrofone, type ResultadoFala } from "@/lib/voz";
import { conferirSignificado } from "@/lib/texto";
import { registrarTentativa, somarTempo } from "@/lib/store";
import { BarraProgresso, BotaoIcone, BotaoMicrofone, BotaoPrimario, BotaoSecundario, BotoesOuvir, Cartao, Pronuncia, useCronometro, VelocidadeVoz } from "./ui";
import { Icone } from "./Icone";

interface Resposta {
  texto: string;
  correta: boolean;
  nota: number;
}

export function TreinoSignificado({
  itens,
  voltar,
  titulo = "Construir",
  aoConcluir,
  proximo,
  tipoRegistro = "construir",
}: {
  itens: ItemFala[];
  voltar: string;
  titulo?: string;
  aoConcluir?: () => void;
  proximo?: { href: string; rotulo: string };
  tipoRegistro?: TipoTentativa;
}) {
  const [i, setI] = useState(0);
  const [resposta, setResposta] = useState<Resposta | null>(null);
  const [texto, setTexto] = useState("");
  const [acertos, setAcertos] = useState<Record<string, boolean>>({});
  const [fim, setFim] = useState(false);
  const concluido = useRef(false);
  useCronometro(somarTempo);

  const item = itens[i];

  // A frase em inglês é lida ao aparecer.
  useEffect(() => {
    if (!item || fim) return;
    const t = setTimeout(() => falar(item.en), 300);
    return () => clearTimeout(t);
  }, [item, fim]);

  const conferir = useCallback(
    (r: ResultadoFala) => {
      if (!item) return;
      const candidatos = [r.texto, ...r.alternativas].filter((t) => t.trim());
      const melhor = candidatos
        .map((t) => ({ t, ...conferirSignificado(item.pt, t) }))
        .sort((a, b) => b.nota - a.nota)[0];
      setResposta(melhor ? { texto: r.texto, correta: melhor.correta, nota: melhor.nota } : { texto: "", correta: false, nota: 0 });
    },
    [item],
  );

  const mic = useMicrofone(conferir, "pt-BR");

  function marcar(acertou: boolean) {
    const av: Avaliacao = {
      correta: acertou,
      nota: acertou ? 10 : Math.min(resposta?.nota ?? 0, 5),
      forma_certa: item.pt,
      destaques: [],
      porque: acertou ? "Entendeu o significado." : "Não lembrou o significado.",
      aceitavel_tambem: [],
      fonte: "local",
    };
    registrarTentativa(tipoRegistro, item, resposta?.texto ?? "", av);
    setAcertos((a) => ({ ...a, [item.id]: acertou }));
    setResposta(null);
    setTexto("");
    if (i + 1 >= itens.length) {
      setFim(true);
      if (!concluido.current) {
        concluido.current = true;
        aoConcluir?.();
      }
    } else setI(i + 1);
  }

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
    const certas = itens.filter((it) => acertos[it.id]).length;
    return (
      <div className="flex min-h-dvh flex-col gap-4 p-5">
        <header className="flex items-center gap-3">
          <BotaoIcone href={voltar} rotulo="Fechar" icone="fechar" />
          <h1 className="font-titulo text-[22px] font-bold">{titulo} concluído</h1>
        </header>
        <Cartao className="gap-2 bg-tinta text-white">
          <span className="rotulo-caps text-sobre-navy">Você entendeu</span>
          <span className="font-titulo text-4xl font-bold">
            {certas}
            <span className="text-lg text-sobre-navy"> de {itens.length}</span>
          </span>
          <span className="text-sm text-sobre-navy">As que você errou voltam amanhã na revisão.</span>
        </Cartao>
        <Cartao className="gap-0 p-0">
          {itens.map((it) => (
            <div key={it.id} className="flex items-center gap-3 border-b border-borda-suave px-4 py-3 last:border-0">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-semibold" lang="en-GB">{it.en}</span>
                <span className="text-xs text-sec">{it.pt}</span>
              </div>
              <span className={`text-sm font-semibold ${acertos[it.id] ? "text-ok" : "text-acento"}`}>{acertos[it.id] ? "certo" : "errou"}</span>
            </div>
          ))}
        </Cartao>
        <div className="mt-auto flex flex-col gap-2.5">
          {proximo && <BotaoPrimario href={proximo.href}>{proximo.rotulo}</BotaoPrimario>}
          <BotaoSecundario
            onClick={() => {
              setI(0);
              setFim(false);
              setAcertos({});
            }}
          >
            Treinar de novo
          </BotaoSecundario>
        </div>
      </div>
    );
  }

  const ouvindo = mic.estado === "ouvindo";

  return (
    <div className="flex min-h-dvh flex-col gap-3.5 p-5" style={{ paddingTop: "max(20px, env(safe-area-inset-top))" }}>
      <header className="flex items-center gap-3">
        <BotaoIcone href={voltar} rotulo="Fechar" icone="fechar" />
        <div className="flex flex-1 flex-col gap-1.5">
          <div className="flex justify-between text-xs">
            <span className="font-semibold">{titulo}</span>
            <span className="text-sec">
              {i + 1} de {itens.length}
            </span>
          </div>
          <BarraProgresso valor={i + (resposta ? 1 : 0)} total={itens.length} />
        </div>
      </header>
      <div className="-my-1 flex justify-end">
        <VelocidadeVoz />
      </div>

      <Cartao className="gap-2.5 p-[18px]">
        <span className="rotulo-caps text-sec">O que quer dizer?</span>
        <div className="flex items-start gap-3">
          <h1 className="flex-1 font-titulo text-[22px] font-semibold leading-snug" lang="en-GB">
            {item.en}
          </h1>
          <button type="button" onClick={() => falar(item.en)} aria-label="Ouvir a frase" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-borda">
            <Icone nome="som" tamanho={18} />
          </button>
        </div>
        <Pronuncia texto={item.pron} />
        <span className="text-[11px] text-sec">{item.rotulo}</span>
      </Cartao>

      {!resposta ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col items-center gap-2 py-1.5">
            <BotaoMicrofone estado={mic.estado} onClick={mic.alternar} rotulo="Dizer o significado" />
            <span className="text-[13px] text-sec" aria-live="polite">
              {ouvindo ? "Ouvindo… toque para terminar" : "Toque e diga em português"}
            </span>
            {ouvindo && mic.parcial && <span className="text-center text-[15px] italic text-tinta">“{mic.parcial}”</span>}
            {mic.erro && <span className="text-center text-[13px] text-acento">{mic.erro}</span>}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (texto.trim()) conferir({ texto: texto.trim(), alternativas: [] });
            }}
          >
            <input
              lang="pt-BR"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Ou escreva o significado…"
              autoCapitalize="sentences"
              className="h-12 min-w-0 flex-1 rounded-xl border border-borda bg-superficie px-3 text-base outline-none focus:border-tinta"
            />
            <button type="submit" disabled={!texto.trim()} className="h-12 rounded-xl bg-tinta px-4 text-sm font-semibold text-white disabled:opacity-40">
              Conferir
            </button>
          </form>
          <button
            type="button"
            onClick={() => setResposta({ texto: "", correta: false, nota: 0 })}
            className="min-h-11 text-[13px] text-sec underline underline-offset-2"
          >
            Não sei, mostrar o significado
          </button>
        </div>
      ) : (
        <Cartao className="aparecer gap-3 p-[18px]">
          {resposta.texto && (
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[15px] font-semibold">
                {resposta.correta && <Icone nome="check" tamanho={18} className="text-ok" />}
                {resposta.correta ? "Acertou!" : "Confira"}
              </span>
            </div>
          )}
          {resposta.texto && (
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-sec">Você disse</span>
              <span className="text-[15px]">“{resposta.texto}”</span>
            </div>
          )}
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-sec">Significa</span>
            <span className="text-lg font-semibold leading-snug">{item.pt}</span>
          </div>
          <BotoesOuvir texto={item.en} />
        </Cartao>
      )}

      <div className="mt-auto grid grid-cols-2 gap-2.5 pt-2">
        {resposta ? (
          <>
            <BotaoResultado rotulo="Errei" forte={!resposta.correta} onClick={() => marcar(false)} />
            <BotaoResultado rotulo="Acertei" forte={resposta.correta} onClick={() => marcar(true)} />
          </>
        ) : (
          <div className="col-span-2 text-center text-xs text-sec">Pense no significado antes de ver a resposta.</div>
        )}
      </div>
    </div>
  );
}

function BotaoResultado({ rotulo, forte, onClick }: { rotulo: string; forte: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-14 rounded-2xl text-[15px] font-semibold ${forte ? "bg-tinta text-white" : "border border-borda bg-superficie text-tinta"}`}
    >
      {rotulo}
    </button>
  );
}
