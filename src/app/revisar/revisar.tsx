"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Avaliacao, Cartao as TCartao } from "@/lib/tipos";
import { marcarPasso, registrarTentativa, responderCartao, somarTempo, useDB } from "@/lib/store";
import { hoje } from "@/lib/datas";
import { filaDoDia, proximoIntervalo, rotuloIntervalo, type Resposta } from "@/lib/srs";
import { filaDaAula, filaDeIds, NOTA_APROVADA, numeroAula, rotuloAula, treinoDeHoje } from "@/lib/treino";
import { useSearchParams } from "next/navigation";
import { catalogo, descreverFiltro, filtrar, filtroDeParams } from "@/lib/catalogo";
import { avaliar } from "@/lib/ia-cliente";
import { falar, useMicrofone, type ResultadoFala } from "@/lib/voz";
import { conferirSignificado, partesDestacadas } from "@/lib/texto";
import { Icone } from "@/components/Icone";
import { BarraProgresso, BotaoMicrofone, BotaoPrimario, BotaoSecundario, BotoesOuvir, Chip, NavInferior, Pronuncia, tituloNota, useCronometro, VelocidadeVoz } from "@/components/ui";

export function Revisar() {
  const db = useDB();
  const dia = hoje();
  // Filtro vindo da trilha (assunto, tipo, parte da aula), se houver.
  const params = useSearchParams();
  const [filtroUrl] = useState(() => {
    const f = filtroDeParams(params);
    return f.assunto || f.tipo || f.tema !== undefined || (f.aula && !db.aulas.some((a) => a.id === f.aula)) ? f : null;
  });
  // "todas" = revisão espaçada do dia; "url" = filtro da trilha; ou o id de uma aula.
  const [filtro, setFiltro] = useState(() => (filtroUrl ? "url" : (filtroDeParams(params).aula ?? "todas")));
  const montarFila = (f: string) => {
    if (f === "url" && filtroUrl) return filaDeIds(db.cartoes, new Set(filtrar(catalogo(db), filtroUrl).map((it) => it.id)), dia).map((c) => c.id);
    const aula = db.aulas.find((a) => a.id === f);
    return (aula ? filaDaAula(db.cartoes, aula, dia) : filaDoDia(db.cartoes, dia)).map((c) => c.id);
  };
  // A fila é montada ao abrir a tela e ao trocar de aula.
  const [fila, setFila] = useState<string[]>(() => montarFila(filtro));
  const [i, setI] = useState(0);
  const [revelado, setRevelado] = useState(false);
  // Resposta escrita ou falada do aluno, já corrigida.
  const [resposta, setResposta] = useState<{ av: Avaliacao; disse: string } | null>(null);
  const aulasComNumero = [...db.aulas].sort(
    (a, b) => (numeroAula(db.aulas, a) ?? 999) - (numeroAula(db.aulas, b) ?? 999) || a.data.localeCompare(b.data),
  );
  const aulaFiltro = db.aulas.find((a) => a.id === filtro);
  const nomeConjunto = filtro === "url" && filtroUrl ? descreverFiltro(db, filtroUrl) : aulaFiltro ? rotuloAula(aulaFiltro, db.aulas).split(" · ")[0] : null;

  function trocarFiltro(f: string) {
    setFiltro(f);
    setFila(montarFila(f));
    setI(0);
    setRevelado(false);
    setResposta(null);
  }

  const seletor = (
    <div className="flex flex-col gap-1.5">
      <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-0.5 [&>button]:shrink-0 [&>button]:whitespace-nowrap">
        {filtroUrl && (
          <Chip ativo={filtro === "url"} onClick={() => trocarFiltro("url")}>
            {descreverFiltro(db, filtroUrl)}
          </Chip>
        )}
        <Chip ativo={filtro === "todas"} onClick={() => trocarFiltro("todas")}>
          Todas
        </Chip>
        {aulasComNumero.map((a) => (
          <Chip key={a.id} ativo={filtro === a.id} onClick={() => trocarFiltro(a.id)}>
            {rotuloAula(a, db.aulas)}
          </Chip>
        ))}
      </div>
      {aulaFiltro && <span className="text-xs text-sec">{aulaFiltro.titulo}</span>}
    </div>
  );
  const marcado = useRef(false);
  useCronometro(somarTempo);

  const cartao = db.cartoes.find((c) => c.id === fila[i]);
  const total = fila.length;
  const acabou = i >= total;

  useEffect(() => {
    if (acabou && total > 0 && !marcado.current) {
      marcado.current = true;
      marcarPasso("revisar");
    }
  }, [acabou, total]);

  function responder(r: Resposta) {
    if (!cartao) return;
    responderCartao(cartao.id, r);
    setRevelado(false);
    setResposta(null);
    setI(i + 1);
  }

  function aoCorrigir(av: Avaliacao, disse: string) {
    setResposta({ av, disse });
    setRevelado(true);
  }

  if (acabou || !cartao) {
    const proximo = treinoDeHoje(db, dia).find((p) => !p.feito && p.chave !== "revisar");
    const amanha = db.cartoes.filter((c) => c.estado !== "novo" && c.proxima_revisao <= dia).length;
    return (
      <div className="flex min-h-dvh flex-col">
        <main className="flex flex-1 flex-col gap-3.5 px-5 pb-4 pt-6">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-sec">Revisão espaçada</span>
            <h1 className="font-titulo text-2xl font-bold">Revisar</h1>
          </div>
          {seletor}
          <section className="flex flex-col gap-2 rounded-3xl bg-tinta p-6 text-white">
            <Icone nome="check" tamanho={28} />
            <span className="font-titulo text-2xl font-bold">
              {nomeConjunto
                ? total
                  ? `Revisão feita: ${nomeConjunto}`
                  : "Nada para revisar aqui"
                : total
                  ? "Revisão do dia feita"
                  : "Nada para revisar agora"}
            </span>
            <span className="text-sm text-sobre-navy">
              {total
                ? `Você revisou ${total} ${total === 1 ? "cartão" : "cartões"}. Os que você errou voltam amanhã.`
                : nomeConjunto
                  ? "Escolha outra aula ou assunto."
                  : "Todos os cartões estão em dia. Escolha uma aula acima para treinar mais."}
              {!nomeConjunto && amanha > 0 && ` Ainda há ${amanha} vencidos: abra a revisão de novo para continuar.`}
            </span>
          </section>
          {nomeConjunto && total > 0 && <BotaoPrimario onClick={() => trocarFiltro(filtro)}>Mais uma rodada</BotaoPrimario>}
          {proximo && !nomeConjunto && <BotaoPrimario href={proximo.href}>Próximo: {proximo.titulo}</BotaoPrimario>}
          {nomeConjunto && <BotaoSecundario onClick={() => trocarFiltro("todas")}>Voltar para a revisão do dia</BotaoSecundario>}
        </main>
        <NavInferior ativa="revisar" />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="flex flex-1 flex-col gap-3.5 px-5 pb-4 pt-5">
        <div className="flex items-end justify-between">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-sec">Revisão espaçada</span>
            <h1 className="font-titulo text-2xl font-bold">Revisar</h1>
          </div>
          <div className="flex items-center gap-2.5">
            <VelocidadeVoz />
            <span className="text-[13px] font-semibold">
              {i + 1} de {total}
            </span>
          </div>
        </div>
        {seletor}
        <BarraProgresso valor={i} total={total} />

        <CartaoRevisao key={cartao.id} cartao={cartao} revelado={revelado} resposta={resposta} />

        {!revelado ? (
          <ResponderRevisao key={`resp-${cartao.id}`} cartao={cartao} aoCorrigir={aoCorrigir} aoDesistir={() => setRevelado(true)} />
        ) : (
          <div className="flex flex-col gap-2">
            {resposta && <span className="text-center text-xs text-sec">Sugestão pela sua resposta em destaque. Pode trocar se achar que errou ou acertou.</span>}
            <div className="grid grid-cols-3 gap-2">
              {(["errei", "dificil", "lembrei"] as const).map((r) => (
                <BotaoResposta
                  key={r}
                  rotulo={r === "errei" ? "Errei" : r === "dificil" ? "Difícil" : "Lembrei"}
                  sub={rotuloIntervalo(proximoIntervalo(cartao, r))}
                  onClick={() => responder(r)}
                  forte={r === (resposta ? sugestao(resposta.av) : "lembrei")}
                />
              ))}
            </div>
          </div>
        )}
      </main>
      <NavInferior ativa="revisar" />
    </div>
  );
}

/** Qual botão a correção sugere: errou → Errei; acertou com ressalvas → Difícil; acertou bem → Lembrei. */
function sugestao(av: Avaliacao): Resposta {
  if (!av.correta) return "errei";
  return av.nota >= NOTA_APROVADA ? "lembrei" : "dificil";
}

/**
 * Cartões normais: aparece o inglês e o aluno diz o significado em português.
 * Cartões de erro corrigido continuam do português para o inglês (mostrar a forma certa entregaria a resposta).
 */
function emSignificado(c: TCartao): boolean {
  return c.origem !== "erro";
}

function avaliarSignificado(esperado: string, r: ResultadoFala): Avaliacao {
  const melhor = [r.texto, ...r.alternativas]
    .filter((t) => t.trim())
    .map((t) => conferirSignificado(esperado, t))
    .sort((a, b) => b.nota - a.nota)[0] ?? { nota: 0, correta: false };
  return {
    correta: melhor.correta,
    nota: melhor.nota,
    forma_certa: esperado,
    destaques: [],
    porque: melhor.correta ? "Entendeu o significado." : "Compare com o significado abaixo.",
    aceitavel_tambem: [],
    fonte: "local",
  };
}

/** Antes de ver a resposta: o aluno escreve ou fala, e o app confere. */
function ResponderRevisao({
  cartao,
  aoCorrigir,
  aoDesistir,
}: {
  cartao: TCartao;
  aoCorrigir: (av: Avaliacao, disse: string) => void;
  aoDesistir: () => void;
}) {
  const [texto, setTexto] = useState("");
  const [corrigindo, setCorrigindo] = useState(false);
  const significado = emSignificado(cartao);
  const corrigir = useCallback(
    async (r: ResultadoFala) => {
      if (!r.texto.trim()) return;
      if (significado) {
        aoCorrigir(avaliarSignificado(cartao.frente_pt, r), r.texto);
        return;
      }
      setCorrigindo(true);
      const av = await avaliar({ frase_pt: cartao.frente_pt, alvo_en: cartao.verso_en, transcricao: r.texto, alternativas: r.alternativas, tipo: "revisao" });
      registrarTentativa("revisao", { id: cartao.id, en: cartao.verso_en, pt: cartao.frente_pt, rotulo: cartao.rotulo }, r.texto, av);
      setCorrigindo(false);
      aoCorrigir(av, r.texto);
    },
    [cartao, aoCorrigir, significado],
  );
  const mic = useMicrofone(corrigir, significado ? "pt-BR" : "en-GB");
  const ouvindo = mic.estado === "ouvindo";

  return (
    <div className="flex flex-col gap-2.5">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (texto.trim()) corrigir({ texto: texto.trim(), alternativas: [] });
        }}
      >
        <input
          lang={significado ? "pt-BR" : "en-GB"}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={significado ? "Escreva o que quer dizer…" : "Escreva a resposta em inglês…"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          disabled={corrigindo}
          className="h-14 min-w-0 flex-1 rounded-2xl border border-borda bg-superficie px-4 text-base outline-none focus:border-tinta"
        />
        <button type="submit" disabled={corrigindo || !texto.trim()} className="h-14 rounded-2xl bg-tinta px-4 text-sm font-semibold text-white disabled:opacity-40">
          Conferir
        </button>
      </form>
      <div className="flex items-center gap-3">
        <BotaoMicrofone estado={corrigindo ? "processando" : mic.estado} onClick={mic.alternar} tamanho="medio" rotulo="Falar a resposta" />
        <div className="flex min-w-0 flex-col">
          <span className="text-sm font-semibold">{corrigindo ? "Conferindo…" : ouvindo ? "Ouvindo… toque para terminar" : significado ? "Ou toque e diga em português" : "Ou toque e fale a resposta"}</span>
          {ouvindo && mic.parcial && (
            <span className="truncate text-sm italic text-sec" lang={significado ? "pt-BR" : "en-GB"}>
              “{mic.parcial}”
            </span>
          )}
          {mic.erro && <span className="text-xs text-acento">{mic.erro}</span>}
        </div>
      </div>
      <button type="button" onClick={aoDesistir} disabled={corrigindo} className="min-h-11 text-[13px] text-sec underline underline-offset-2">
        {significado ? "Não sei, mostrar o significado" : "Não lembro, mostrar a resposta"}
      </button>
    </div>
  );
}

function BotaoResposta({ rotulo, sub, onClick, forte }: { rotulo: string; sub: string; onClick: () => void; forte?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-16 flex-col items-center justify-center gap-0.5 rounded-2xl ${forte ? "bg-tinta text-white" : "border border-borda bg-superficie text-tinta"}`}
    >
      <span className="text-[15px] font-semibold">{rotulo}</span>
      <span className={`text-xs ${forte ? "text-sobre-navy" : "text-sec"}`}>{sub}</span>
    </button>
  );
}

function CartaoRevisao({ cartao, revelado, resposta }: { cartao: TCartao; revelado: boolean; resposta: { av: Avaliacao; disse: string } | null }) {
  const ehErro = cartao.origem === "erro";
  const significado = emSignificado(cartao);
  const frente = significado ? cartao.verso_en : cartao.frente_pt;
  const verso = significado ? cartao.frente_pt : cartao.verso_en;
  const grande = frente.length < 28;

  // Significado: o inglês é lido ao aparecer. Erro corrigido: lido ao revelar.
  useEffect(() => {
    if (significado || revelado) falar(cartao.verso_en);
  }, [significado, revelado, cartao.verso_en]);

  return (
    <section className="flex min-h-[240px] flex-col gap-3.5 rounded-3xl bg-superficie px-5 py-6">
      <div className="flex justify-between gap-2 text-xs text-sec">
        <span>{ehErro ? "Como se diz certo?" : "O que quer dizer?"}</span>
        <span className="truncate">
          {cartao.estado === "dificil" ? "Difícil · " : cartao.estado === "novo" ? "Novo · " : ""}
          {cartao.rotulo}
        </span>
      </div>
      <div className="flex items-start gap-3">
        <span className={`flex-1 font-titulo font-bold leading-tight ${grande ? "text-[30px]" : "text-[22px]"}`} lang={significado ? "en-GB" : "pt-BR"}>
          {frente}
        </span>
        {significado && (
          <button type="button" onClick={() => falar(cartao.verso_en)} aria-label="Ouvir" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-borda">
            <Icone nome="som" tamanho={18} />
          </button>
        )}
      </div>
      {significado && <Pronuncia texto={cartao.pron} className="-mt-2" />}
      {revelado && resposta && <ResultadoResposta av={resposta.av} disse={resposta.disse} />}
      {revelado && (
        <div className="aparecer flex flex-col gap-3.5 border-t border-borda-suave pt-3.5">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className={`font-titulo font-bold text-acento ${verso.length < 24 ? "text-[30px]" : "text-[22px]"} leading-tight`} lang={significado ? "pt-BR" : "en-GB"}>
              {verso}
            </span>
            {!significado && cartao.pron && <Pronuncia texto={cartao.pron} className="basis-full" />}
          </div>
          {cartao.exemplo_en && (
            <div className="flex flex-col gap-1 rounded-[14px] bg-fundo px-3.5 py-3">
              <span className="text-base font-semibold" lang="en-GB">
                {cartao.exemplo_en}
              </span>
              {cartao.exemplo_pt && <span className="text-[13px] text-sec">{cartao.exemplo_pt}</span>}
            </div>
          )}
          {!cartao.exemplo_en && cartao.exemplo_pt && (
            <div className="rounded-[14px] bg-fundo px-3.5 py-3 text-[13px] leading-relaxed">{ehErro ? `Por quê: ${cartao.exemplo_pt}` : cartao.exemplo_pt}</div>
          )}
          <BotoesOuvir texto={cartao.verso_en} compacto />
          {!resposta && <FalarEmVozAlta cartao={cartao} />}
        </div>
      )}
    </section>
  );
}

function ResultadoResposta({ av, disse }: { av: Avaliacao; disse: string }) {
  return (
    <div className={`aparecer flex flex-col gap-1 rounded-xl px-3.5 py-3 text-[13px] ${av.correta ? "bg-ok-suave" : "bg-acento-suave"}`}>
      <span className="flex items-center gap-1.5 text-[15px] font-semibold">
        {av.correta && <Icone nome="check" tamanho={16} className="text-ok" />}
        {av.correta ? "Acertou!" : "Não foi dessa vez"} · {av.nota}/10
      </span>
      <span>
        Sua resposta: <span className={av.correta ? "font-semibold" : "line-through"}>{disse}</span>
      </span>
      {!av.correta && av.destaques.length > 0 && (
        <span lang="en-GB">
          {partesDestacadas(av.forma_certa, av.destaques).map((p, k) =>
            p.destaque ? <b key={k} className="text-acento">{p.texto}</b> : <span key={k}>{p.texto}</span>,
          )}
        </span>
      )}
      <span className="text-sec">{av.porque}</span>
    </div>
  );
}

function FalarEmVozAlta({ cartao }: { cartao: TCartao }) {
  const [av, setAv] = useState<Avaliacao | null>(null);
  const [disse, setDisse] = useState("");
  const [corrigindo, setCorrigindo] = useState(false);
  const corrigir = useCallback(
    async (r: ResultadoFala) => {
      setDisse(r.texto);
      setCorrigindo(true);
      const res = await avaliar({ frase_pt: cartao.frente_pt, alvo_en: cartao.verso_en, transcricao: r.texto, alternativas: r.alternativas, tipo: "revisao" });
      setCorrigindo(false);
      setAv(res);
      registrarTentativa("revisao", { id: cartao.id, en: cartao.verso_en, pt: cartao.frente_pt, rotulo: cartao.rotulo }, r.texto, res);
    },
    [cartao],
  );
  const mic = useMicrofone(corrigir);
  const ouvindo = mic.estado === "ouvindo";

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={mic.alternar}
        disabled={corrigindo}
        className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-semibold ${
          ouvindo ? "mic-ouvindo border-acento bg-acento text-white" : "border-borda bg-superficie text-tinta"
        }`}
      >
        <Icone nome="mic" tamanho={18} />
        {corrigindo ? "Corrigindo…" : ouvindo ? "Ouvindo… toque para terminar" : av ? "Falar de novo" : "Falar a frase em voz alta"}
      </button>
      {mic.erro && <span className="text-center text-xs text-acento">{mic.erro}</span>}
      {av && (
        <div className={`aparecer flex flex-col gap-1 rounded-xl px-3 py-2.5 text-[13px] ${av.correta ? "bg-ok-suave" : "bg-acento-suave"}`}>
          <span className="font-semibold">
            {tituloNota(av.nota, av.correta)} · {av.nota}/10
          </span>
          {!av.correta && (
            <span>
              Você disse: <span className="line-through" lang="en-GB">{disse}</span>
            </span>
          )}
          {!av.correta && (
            <span lang="en-GB">
              {partesDestacadas(av.forma_certa, av.destaques).map((p, k) =>
                p.destaque ? <b key={k} className="text-acento">{p.texto}</b> : <span key={k}>{p.texto}</span>,
              )}
            </span>
          )}
          <span className="text-sec">{av.porque}</span>
        </div>
      )}
    </div>
  );
}
