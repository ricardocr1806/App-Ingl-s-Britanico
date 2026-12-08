"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Avaliacao, Dialogo } from "@/lib/tipos";
import { marcarDialogoFeito, marcarPasso, registrarTentativa, somarTempo, useDB } from "@/lib/store";
import { ALUNO, BLOCOS, nomeBloco } from "@/lib/conteudo";
import { hoje } from "@/lib/datas";
import { blocoAtual, idDialogo, proximoDialogo, treinoDeHoje } from "@/lib/treino";
import { avaliar } from "@/lib/ia-cliente";
import { falar, pararFala, useMicrofone, type ResultadoFala } from "@/lib/voz";
import { partesDestacadas } from "@/lib/texto";
import { Icone } from "@/components/Icone";
import { BotaoMicrofone, BotaoPrimario, BotaoSecundario, Cabecalho, DigitarFrase, tituloNota, useCronometro, VelocidadeVoz } from "@/components/ui";

const EU = ALUNO.nome; // "Ricardo"

export function Conversar() {
  const db = useDB();
  const params = useSearchParams();
  const ehHoje = params.get("hoje") === "1";
  const bloco = BLOCOS.find((b) => b.id === Number(params.get("bloco"))) ?? blocoAtual(db);
  const [indice, setIndice] = useState(() => {
    const d = Number(params.get("d"));
    return Number.isInteger(d) && d >= 0 && d < bloco.conversar.length ? d : proximoDialogo(db, bloco).indice;
  });
  useCronometro(somarTempo);
  const dialogo = bloco.conversar[indice];

  return (
    <SessaoDialogo
      key={`${bloco.id}-${indice}`}
      dialogo={dialogo}
      blocoId={bloco.id}
      indice={indice}
      total={bloco.conversar.length}
      ehHoje={ehHoje}
      aoTrocarDialogo={setIndice}
      feitos={db.progresso.dialogosFeitos}
    />
  );
}

function SessaoDialogo({
  dialogo,
  blocoId,
  indice,
  total,
  ehHoje,
  aoTrocarDialogo,
  feitos,
}: {
  dialogo: Dialogo;
  blocoId: number;
  indice: number;
  total: number;
  ehHoje: boolean;
  aoTrocarDialogo: (i: number) => void;
  feitos: string[];
}) {
  const db = useDB();
  const parceiro = dialogo.falas.find((f) => f.quem !== EU)?.quem ?? "Parceiro";
  const [meuPapel, setMeuPapel] = useState(EU);
  const [pos, setPos] = useState(0); // próxima fala a acontecer
  const [traducao, setTraducao] = useState(true);
  const [ouvindoTudo, setOuvindoTudo] = useState(false);
  const [av, setAv] = useState<Avaliacao | null>(null);
  const [disse, setDisse] = useState("");
  const [corrigindo, setCorrigindo] = useState(false);
  const [dica, setDica] = useState(false);
  const execucao = useRef(0);
  const fimRef = useRef<HTMLDivElement>(null);
  const concluido = useRef(false);

  const atual = dialogo.falas[pos];
  const acabou = pos >= dialogo.falas.length;
  const minhaVez = !!atual && atual.quem === meuPapel;

  // Fala do personagem: o app lê em voz britânica e avança sozinho.
  useEffect(() => {
    if (!atual || minhaVez || ouvindoTudo) return;
    const id = ++execucao.current;
    const t = setTimeout(() => {
      falar(atual.en).then(() => {
        if (execucao.current === id) setPos((p) => p + 1);
      });
    }, 350);
    return () => clearTimeout(t);
  }, [atual, minhaVez, ouvindoTudo]);

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [pos, av]);

  useEffect(() => {
    if (acabou && !concluido.current) {
      concluido.current = true;
      marcarDialogoFeito(idDialogo(blocoId, indice));
      if (ehHoje) marcarPasso("conversar");
    }
  }, [acabou, blocoId, indice, ehHoje]);

  useEffect(() => () => pararFala(), []);

  const corrigir = useCallback(
    async (r: ResultadoFala) => {
      if (!atual) return;
      setDisse(r.texto);
      setCorrigindo(true);
      const anterior = dialogo.falas[pos - 1];
      const res = await avaliar({
        frase_pt: atual.pt,
        alvo_en: atual.en,
        transcricao: r.texto,
        alternativas: r.alternativas,
        pergunta_en: anterior?.en,
        tipo: "conversar",
      });
      setCorrigindo(false);
      setAv(res);
      registrarTentativa("conversar", { id: `${idDialogo(blocoId, indice)}-f${pos}`, en: atual.en, pt: atual.pt, rotulo: `${nomeBloco(blocoId)} · ${dialogo.titulo}` }, r.texto, res);
    },
    [atual, dialogo, pos, blocoId, indice],
  );
  const mic = useMicrofone(corrigir);

  function continuar() {
    setAv(null);
    setDisse("");
    setDica(false);
    setPos((p) => p + 1);
  }

  function reiniciar(papel = meuPapel) {
    execucao.current++;
    pararFala();
    setMeuPapel(papel);
    setAv(null);
    setDica(false);
    setPos(0);
    concluido.current = false;
  }

  async function ouvirTudo() {
    if (ouvindoTudo) {
      execucao.current++;
      pararFala();
      setOuvindoTudo(false);
      return;
    }
    const id = ++execucao.current;
    setOuvindoTudo(true);
    for (const f of dialogo.falas) {
      await falar(f.en);
      if (execucao.current !== id) return;
      await new Promise((r) => setTimeout(r, 250));
    }
    if (execucao.current === id) setOuvindoTudo(false);
  }

  const visiveis = ouvindoTudo || acabou ? dialogo.falas : dialogo.falas.slice(0, pos);
  const anterior = dialogo.falas[pos - 1];
  const proximo = ehHoje ? treinoDeHoje(db, hoje()).find((p) => !p.feito && p.chave !== "conversar") : undefined;
  const papelOutro = meuPapel === EU ? parceiro : EU;

  return (
    <div className="flex min-h-dvh flex-col gap-3.5 p-5" style={{ paddingTop: "max(20px, env(safe-area-inset-top))" }}>
      <Cabecalho voltar={ehHoje ? "/" : "/falar"} sobretitulo={`Conversar · ${nomeBloco(blocoId)} · Diálogo ${indice + 1}`} titulo={dialogo.titulo} />

      <div className="flex flex-wrap gap-2">
        <Pilula ativa={traducao} onClick={() => setTraducao((t) => !t)}>
          Tradução
        </Pilula>
        <Pilula onClick={() => reiniciar(papelOutro)}>
          <Icone nome="trocar" tamanho={14} /> Trocar papéis
        </Pilula>
        <Pilula ativa={ouvindoTudo} onClick={ouvirTudo}>
          <Icone nome={ouvindoTudo ? "pause" : "som"} tamanho={14} /> {ouvindoTudo ? "Parar" : "Ouvir tudo"}
        </Pilula>
        <VelocidadeVoz />
      </div>
      <span className="-mt-1.5 text-xs text-sec">
        Você é {meuPapel === EU ? "você mesmo" : meuPapel}. {meuPapel === EU ? parceiro : EU} fala primeiro pelo app.
      </span>

      <div className="flex flex-1 flex-col gap-2.5">
        {visiveis.map((f, k) => {
          const eu = f.quem === meuPapel;
          return (
            <div key={k} className={`aparecer flex max-w-[82%] flex-col gap-[3px] ${eu ? "self-end" : "self-start"}`}>
              <span className={`text-[11px] text-sec ${eu ? "text-right" : ""}`}>{eu ? "Você" : f.quem}</span>
              <button
                type="button"
                onClick={() => falar(f.en)}
                className={`flex flex-col gap-[3px] rounded-2xl px-3.5 py-2.5 text-left ${
                  eu ? "rounded-br-[4px] bg-tinta text-white" : "rounded-bl-[4px] bg-superficie text-tinta"
                }`}
              >
                <span className="text-[15px] leading-snug" lang="en-GB">
                  {f.en}
                </span>
                {traducao && <span className={`text-xs ${eu ? "text-sobre-navy" : "text-sec"}`}>{f.pt}</span>}
              </button>
            </div>
          );
        })}
        {!acabou && !minhaVez && !ouvindoTudo && atual && (
          <span className="self-start text-xs text-sec">{atual.quem} está falando…</span>
        )}
      </div>

      {!acabou && minhaVez && !ouvindoTudo && (
        <section className="aparecer flex flex-col gap-3 rounded-[20px] border-2 border-acento bg-superficie p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="rotulo-caps font-semibold text-acento">Sua vez{meuPapel === EU ? `, ${EU}` : ` (${meuPapel})`}</span>
            {anterior && (
              <span className="truncate text-xs text-sec" lang="en-GB">
                {anterior.quem}: {anterior.en}
              </span>
            )}
          </div>
          <span className="text-[17px] font-semibold">{atual.pt}</span>
          {(dica || av?.correta) && (
            <span className="text-sm text-sec" lang="en-GB">
              {atual.en}
            </span>
          )}

          {av ? (
            <div className={`aparecer flex flex-col gap-1.5 rounded-xl px-3 py-2.5 text-[13px] ${av.correta ? "bg-ok-suave" : "bg-acento-suave"}`}>
              <span className="flex justify-between font-semibold">
                <span>{tituloNota(av.nota, av.correta)}</span>
                <span>{av.nota} / 10</span>
              </span>
              {!av.correta && (
                <>
                  <span className="text-sec">
                    Você disse: <span className="line-through" lang="en-GB">{disse}</span>
                  </span>
                  <span className="text-[15px] font-semibold" lang="en-GB">
                    {partesDestacadas(av.forma_certa, av.destaques).map((p, k) =>
                      p.destaque ? <span key={k} className="text-acento">{p.texto}</span> : <span key={k}>{p.texto}</span>,
                    )}
                  </span>
                </>
              )}
              <span>{av.porque}</span>
              {av.aviso_transcricao && <span className="text-acento-escuro">{av.aviso_transcricao}</span>}
              <div className="mt-1 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => { setAv(null); setDisse(""); }} className="h-11 rounded-xl border border-borda bg-superficie font-semibold text-tinta">
                  Repetir
                </button>
                <button type="button" onClick={continuar} className="h-11 rounded-xl bg-tinta font-semibold text-white">
                  Continuar
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2.5">
                <BotaoMicrofone tamanho="medio" estado={corrigindo ? "processando" : mic.estado} onClick={mic.alternar} rotulo="Responder falando" />
                <span className="flex-1 text-[13px] leading-snug text-sec" aria-live="polite">
                  {corrigindo
                    ? "Corrigindo…"
                    : mic.estado === "ouvindo"
                      ? mic.parcial
                        ? `“${mic.parcial}”`
                        : "Ouvindo… toque para terminar"
                      : "Fale a resposta em inglês. Se travar, toque em Dica."}
                </span>
                {!dica && (
                  <button type="button" onClick={() => setDica(true)} className="flex h-11 items-center gap-1 rounded-xl border border-borda px-3 text-[13px] font-semibold">
                    <Icone nome="lampada" tamanho={15} /> Dica
                  </button>
                )}
              </div>
              {mic.erro && <span className="text-xs text-acento">{mic.erro}</span>}
              {!corrigindo && <DigitarFrase onEnviar={(t) => corrigir({ texto: t, alternativas: [] })} />}
            </>
          )}
        </section>
      )}

      {acabou && !ouvindoTudo && (
        <section className="aparecer flex flex-col gap-2.5 rounded-[20px] bg-tinta p-[18px] text-white">
          <span className="flex items-center gap-2 font-titulo text-xl font-bold">
            <Icone nome="check" /> Diálogo concluído
          </span>
          <span className="text-sm text-sobre-navy">
            {meuPapel === EU ? `Agora troque os papéis e seja ${parceiro}.` : "Você fez os dois papéis. Muito bem!"}
          </span>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button type="button" onClick={() => reiniciar(papelOutro)} className="h-11 rounded-xl bg-navy-medio text-sm font-semibold">
              Trocar papéis
            </button>
            <button type="button" onClick={() => reiniciar()} className="h-11 rounded-xl bg-navy-medio text-sm font-semibold">
              De novo
            </button>
          </div>
        </section>
      )}

      {acabou && !ouvindoTudo && (
        <div className="flex flex-col gap-2.5">
          {proximo ? (
            <BotaoPrimario href={proximo.href}>Próximo: {proximo.titulo}</BotaoPrimario>
          ) : indice + 1 < total ? (
            <BotaoPrimario onClick={() => aoTrocarDialogo(indice + 1)}>Próximo diálogo</BotaoPrimario>
          ) : (
            <BotaoPrimario href="/falar">Escolher outro bloco</BotaoPrimario>
          )}
          <BotaoSecundario href={ehHoje ? "/" : "/falar"}>{ehHoje ? "Voltar para Hoje" : "Voltar"}</BotaoSecundario>
        </div>
      )}

      {total > 1 && !ehHoje && (
        <div className="flex justify-center gap-1.5 pt-1">
          {Array.from({ length: total }, (_, k) => (
            <button
              key={k}
              type="button"
              onClick={() => aoTrocarDialogo(k)}
              className={`h-9 min-w-9 rounded-full px-3 text-xs font-semibold ${k === indice ? "bg-tinta text-white" : feitos.includes(idDialogo(blocoId, k)) ? "bg-navy-suave" : "border border-borda bg-superficie"}`}
              aria-label={`Diálogo ${k + 1}`}
            >
              {k + 1}
            </button>
          ))}
        </div>
      )}
      <div ref={fimRef} />
    </div>
  );
}

function Pilula({ ativa, children, onClick }: { ativa?: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativa}
      className={`flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium ${ativa ? "border border-tinta bg-tinta text-white" : "border border-borda bg-superficie text-tinta"}`}
    >
      {children}
    </button>
  );
}
