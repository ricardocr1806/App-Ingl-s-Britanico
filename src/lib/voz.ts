"use client";
// Voz: leitura em inglês britânico (TTS) e reconhecimento de fala (Web Speech API, en-GB).
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

// --- Velocidade da voz (escolhida pelo aluno, salva no aparelho) --------------

export type Velocidade = "normal" | "devagar" | "bem-devagar";
export const VELOCIDADES: Velocidade[] = ["normal", "devagar", "bem-devagar"];
export const NOME_VELOCIDADE: Record<Velocidade, string> = { normal: "normal", devagar: "devagar", "bem-devagar": "bem devagar" };
const TAXA: Record<Velocidade, number> = { normal: 0.95, devagar: 0.75, "bem-devagar": 0.6 };
const CHAVE_VELOCIDADE = "ingles-diogo:velocidade-voz";
const ouvintesVelocidade = new Set<() => void>();

export function velocidadeAtual(): Velocidade {
  if (typeof window === "undefined") return "normal";
  const v = localStorage.getItem(CHAVE_VELOCIDADE) as Velocidade | null;
  return v && VELOCIDADES.includes(v) ? v : "normal";
}

export function definirVelocidade(v: Velocidade) {
  localStorage.setItem(CHAVE_VELOCIDADE, v);
  ouvintesVelocidade.forEach((o) => o());
}

export function useVelocidade(): Velocidade {
  return useSyncExternalStore(
    (fn) => {
      ouvintesVelocidade.add(fn);
      return () => ouvintesVelocidade.delete(fn);
    },
    velocidadeAtual,
    () => "normal",
  );
}

// --- TTS --------------------------------------------------------------------

const vozes: Record<"en" | "pt", SpeechSynthesisVoice | null | undefined> = { en: undefined, pt: undefined };

function escolherVoz(idioma: "en" | "pt"): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const todas = window.speechSynthesis.getVoices();
  if (!todas.length) return null;
  const lang = (v: SpeechSynthesisVoice) => v.lang.replace("_", "-").toLowerCase();
  if (idioma === "pt") {
    const br = todas.filter((v) => lang(v) === "pt-br");
    const preferidas = ["Google português do Brasil", "Luciana", "Felipe", "Microsoft Francisca", "Microsoft Antonio"];
    for (const nome of preferidas) {
      const v = br.find((x) => x.name.includes(nome));
      if (v) return v;
    }
    return br[0] ?? todas.find((v) => lang(v).startsWith("pt")) ?? null;
  }
  const gb = todas.filter((v) => lang(v) === "en-gb");
  const preferidas = ["Google UK English Female", "Google UK English Male", "Daniel", "Serena", "Kate", "Martha", "Arthur", "Microsoft Libby", "Microsoft Sonia", "Microsoft Ryan"];
  for (const nome of preferidas) {
    const v = gb.find((x) => x.name.includes(nome));
    if (v) return v;
  }
  return gb[0] ?? todas.find((v) => lang(v).startsWith("en")) ?? null;
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  window.speechSynthesis.addEventListener?.("voiceschanged", () => {
    vozes.en = escolherVoz("en");
    vozes.pt = escolherVoz("pt");
  });
}

export function ttsDisponivel(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

// Guarda a fala atual (alguns navegadores perdem o "onend" se ela for descartada da memória).
let falaAtual: SpeechSynthesisUtterance | null = null;
// Fim da última fala (voz do aparelho ou áudio): a troca de uma para a outra precisa de um respiro,
// senão o celular corta o começo da próxima.
let ultimoFim = { tipo: "" as "" | "aparelho" | "audio", em: 0 };
const RESPIRO_TROCA_MS = 280;

async function respiroSeTrocar(tipo: "aparelho" | "audio") {
  if (ultimoFim.tipo && ultimoFim.tipo !== tipo) {
    const falta = RESPIRO_TROCA_MS - (Date.now() - ultimoFim.em);
    if (falta > 0) await new Promise((r) => setTimeout(r, falta));
  }
}

// Cada pararFala() troca a geração: uma fala que ainda estava baixando ou esperando
// não começa depois. E nada toca enquanto o microfone está ouvindo (no iPhone, um
// áudio que começa a tocar deixa o reconhecimento de fala "surdo").
let geracao = 0;
let micAtivo = false;

async function dizer(texto: string, idioma: "en" | "pt", taxa: number): Promise<void> {
  if (micAtivo) return;
  const g = geracao;
  encerrarAnterior?.();
  audio?.pause();
  if (!ttsDisponivel()) return;
  await respiroSeTrocar("aparelho");
  if (g !== geracao || micAtivo) return;
  await new Promise<void>((resolve) => {
    const s = window.speechSynthesis;
    if (s.speaking || s.pending) s.cancel();
    if (!vozes[idioma]) vozes[idioma] = escolherVoz(idioma);
    const u = new SpeechSynthesisUtterance(texto.replace(/…/g, "..."));
    falaAtual = u;
    u.lang = idioma === "en" ? "en-GB" : "pt-BR";
    const voz = vozes[idioma];
    if (voz) u.voice = voz;
    u.rate = taxa;
    let terminou = false;
    const fim = () => {
      if (terminou) return;
      terminou = true;
      clearTimeout(timer);
      if (falaAtual === u) falaAtual = null;
      ultimoFim = { tipo: "aparelho", em: Date.now() };
      resolve();
    };
    // Se o navegador não avisar o fim, confere se ainda está falando antes de seguir (nunca corta a fala).
    const estimado = 1200 + (texto.split(/\s+/).length * 420) / taxa;
    let extra = 0;
    const conferir = () => {
      if (window.speechSynthesis.speaking && falaAtual === u && extra < 40) {
        extra++;
        timer = setTimeout(conferir, 250);
      } else fim();
    };
    let timer = setTimeout(conferir, estimado);
    u.onend = fim;
    u.onerror = fim;
    s.speak(u);
  });
}

// Voz britânica neural (servidor). Se falhar (sem internet, por exemplo), usa a voz do aparelho.
const RITMO_AUDIO: Record<Velocidade, number> = { normal: 1, devagar: 0.82, "bem-devagar": 0.68 };
let audio: HTMLAudioElement | null = null;
let vozServidorFalhou = 0; // horário da última falha (evita insistir sem internet)
let encerrarAnterior: (() => void) | null = null; // conclui a fala interrompida

// Áudios já baixados (para tocar sem esperar a internet no meio da revisão).
const prontos = new Map<string, Promise<string | null>>();
const MAX_PRONTOS = 40;

function urlVoz(texto: string) {
  return `/api/voz?v=2&t=${encodeURIComponent(texto.replace(/…/g, "..."))}`;
}

/** Baixa antes o áudio britânico destas frases, para não haver espera nem corte ao tocar. */
export function prepararIngles(textos: string[]) {
  if (typeof window === "undefined" || Date.now() - vozServidorFalhou < 60000) return;
  for (const t of textos) {
    if (!t || prontos.has(t)) continue;
    prontos.set(
      t,
      fetch(urlVoz(t))
        .then((r) => (r.ok ? r.blob() : null))
        .then((b) => (b && b.size ? URL.createObjectURL(b) : null))
        .catch(() => null),
    );
    if (prontos.size > MAX_PRONTOS) {
      const [velho, url] = prontos.entries().next().value as [string, Promise<string | null>];
      prontos.delete(velho);
      url.then((u) => u && URL.revokeObjectURL(u));
    }
  }
}

function tocarAudio(src: string, ritmo: number): Promise<boolean> {
  return new Promise((resolve) => {
    audio ??= new Audio();
    const a = audio;
    encerrarAnterior?.();
    a.pause();
    let terminou = false;
    const fim = (ok: boolean) => {
      if (terminou) return;
      terminou = true;
      clearTimeout(timer);
      if (encerrarAnterior === interromper) encerrarAnterior = null;
      a.onended = a.onerror = a.onpause = null;
      resolve(ok);
    };
    const interromper = () => fim(true);
    encerrarAnterior = interromper;
    // Se não começar a tocar em 8 s (internet ruim), usa a voz do aparelho.
    const timer = setTimeout(() => {
      a.pause();
      fim(false);
    }, 8000);
    a.src = src;
    a.playbackRate = ritmo;
    a.defaultPlaybackRate = ritmo;
    a.preservesPitch = true;
    a.onended = () => {
      ultimoFim = { tipo: "audio", em: Date.now() };
      fim(true);
    };
    a.onerror = () => fim(false);
    a.play()
      .then(() => {
        clearTimeout(timer);
        a.playbackRate = ritmo;
        a.onpause = () => fim(true); // pararFala() ou outra fala começou
      })
      // AbortError = outra fala começou antes desta tocar: não é falha da voz.
      .catch((e: unknown) => fim(e instanceof DOMException && e.name === "AbortError"));
  });
}

/**
 * Lê o texto em inglês com a voz britânica, na velocidade escolhida pelo aluno.
 * `devagar` (botão "Devagar") usa sempre a mais lenta.
 */
export async function falar(texto: string, devagar = false): Promise<void> {
  const v: Velocidade = devagar ? "bem-devagar" : velocidadeAtual();
  if (micAtivo) return;
  const g = geracao;
  if (typeof window !== "undefined" && Date.now() - vozServidorFalhou > 60000) {
    if (ttsDisponivel() && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) window.speechSynthesis.cancel();
    const pronto = prontos.has(texto) ? await prontos.get(texto) : null;
    await respiroSeTrocar("audio");
    if (g !== geracao || micAtivo) return;
    const ok = await tocarAudio(pronto ?? urlVoz(texto), RITMO_AUDIO[v]);
    if (ok) return;
    vozServidorFalhou = Date.now();
  }
  return dizer(texto, "en", TAXA[v]);
}

/** Lê um texto em português (instruções e frases-guia da revisão falada). */
export function falarPt(texto: string): Promise<void> {
  return dizer(texto.replace(/\s+\/\s+/g, " ou ").replace(/\s+\+\s+/g, " mais "), "pt", 1);
}

export function pararFala() {
  geracao++;
  encerrarAnterior?.();
  audio?.pause();
  if (ttsDisponivel()) window.speechSynthesis.cancel();
}

/** Antes de ouvir: para toda fala e solta o áudio, para o iPhone liberar o microfone. */
function liberarParaMicrofone() {
  pararFala();
  if (audio) {
    audio.removeAttribute("src");
    audio.load();
  }
}

// --- Reconhecimento de fala -------------------------------------------------

interface ResultadoReconhecimento {
  transcript: string;
}
interface EventoReconhecimento {
  resultIndex: number;
  results: ArrayLike<ArrayLike<ResultadoReconhecimento> & { isFinal: boolean }>;
}
interface Reconhecedor {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: EventoReconhecimento) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

function construtor(): (new () => Reconhecedor) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Reconhecedor; webkitSpeechRecognition?: new () => Reconhecedor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function reconhecimentoDisponivel(): boolean {
  return construtor() !== null;
}

export type EstadoMic = "parado" | "ouvindo" | "processando";

export interface ResultadoFala {
  texto: string;
  alternativas: string[];
}

const ERROS: Record<string, string> = {
  "not-allowed": "Permita o uso do microfone para falar as frases.",
  "service-not-allowed": "O navegador bloqueou o reconhecimento de fala.",
  "no-speech": "Não ouvi nada. Toque no microfone e fale a frase.",
  "audio-capture": "Não encontrei um microfone neste aparelho.",
  network: "Sem conexão para reconhecer a fala. Digite a frase abaixo.",
};

/**
 * Hook do microfone. Toque para começar; toque de novo para terminar.
 * Chama `aoTerminar` com a transcrição final (e alternativas).
 */
export function useMicrofone(aoTerminar: (r: ResultadoFala) => void, idioma: "en-GB" | "pt-BR" = "en-GB") {
  const [estado, setEstado] = useState<EstadoMic>("parado");
  const [parcial, setParcial] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const rec = useRef<Reconhecedor | null>(null);
  const finais = useRef<string[]>([]);
  const alternativas = useRef<string[]>([]);
  const interino = useRef("");
  const vigia = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callback = useRef(aoTerminar);
  useEffect(() => {
    callback.current = aoTerminar;
  }, [aoTerminar]);

  useEffect(
    () => () => {
      rec.current?.abort();
      micAtivo = false;
      if (vigia.current) clearTimeout(vigia.current);
    },
    [],
  );

  const iniciar = useCallback(() => {
    const C = construtor();
    if (!C) {
      setErro("Este navegador não reconhece fala. Use o Chrome ou o Safari, ou digite a frase.");
      return;
    }
    liberarParaMicrofone();
    micAtivo = true;
    setErro(null);
    setParcial("");
    finais.current = [];
    alternativas.current = [];
    interino.current = "";
    const r = new C();
    r.lang = idioma;
    r.interimResults = true;
    r.maxAlternatives = 3;
    r.continuous = false; // termina sozinho após uma pausa (mais estável no Android)
    // Se nada for reconhecido em 9 s, encerra (em vez de ficar "Ouvindo…" para sempre).
    const armarVigia = (ms: number) => {
      if (vigia.current) clearTimeout(vigia.current);
      vigia.current = setTimeout(() => {
        if (rec.current === r) r.stop();
      }, ms);
    };
    armarVigia(9000);
    r.onresult = (e) => {
      let parte = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) {
          finais.current.push(res[0].transcript.trim());
          for (let k = 1; k < res.length; k++) alternativas.current.push(res[k].transcript.trim());
        } else parte += res[0].transcript;
      }
      interino.current = parte.trim();
      setParcial([...finais.current, interino.current].filter(Boolean).join(" "));
      armarVigia(4000); // já ouviu algo: termina 4 s depois da última palavra
    };
    r.onerror = (e) => {
      if (e.error !== "aborted") setErro(ERROS[e.error] ?? "Não consegui ouvir. Tente de novo.");
    };
    r.onend = () => {
      if (vigia.current) clearTimeout(vigia.current);
      micAtivo = false;
      if (rec.current === r) rec.current = null;
      // O Safari às vezes termina sem marcar a frase como final: usa o que ouviu.
      const texto = (finais.current.join(" ") || interino.current).trim();
      setEstado("parado");
      if (texto) callback.current({ texto, alternativas: alternativas.current });
      else setErro((e) => e ?? "Não ouvi nada. Toque no microfone e fale de novo.");
    };
    rec.current = r;
    try {
      r.start();
      setEstado("ouvindo");
    } catch {
      micAtivo = false;
      rec.current = null;
      if (vigia.current) clearTimeout(vigia.current);
      setErro("Não consegui abrir o microfone.");
    }
  }, [idioma]);

  const parar = useCallback(() => {
    rec.current?.stop();
  }, []);

  const alternar = useCallback(() => {
    if (rec.current) parar();
    else iniciar();
  }, [iniciar, parar]);

  return { estado, parcial, erro, alternar, parar, disponivel: reconhecimentoDisponivel() };
}
