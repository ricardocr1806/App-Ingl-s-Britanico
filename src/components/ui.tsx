"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Icone, type NomeIcone } from "./Icone";
import { definirVelocidade, falar, NOME_VELOCIDADE, useVelocidade, VELOCIDADES } from "@/lib/voz";
import type { Avaliacao } from "@/lib/tipos";
import { partesDestacadas } from "@/lib/texto";

// --- Estrutura ----------------------------------------------------------------

export type Aba = "hoje" | "aulas" | "estudar" | "revisar" | "ouvir";

const ABAS: { chave: Aba; href: string; rotulo: string; icone: NomeIcone }[] = [
  { chave: "hoje", href: "/", rotulo: "Hoje", icone: "casa" },
  { chave: "aulas", href: "/aulas", rotulo: "Aulas", icone: "livro" },
  { chave: "estudar", href: "/estudar", rotulo: "Assuntos", icone: "camadas" },
  { chave: "revisar", href: "/revisar", rotulo: "Revisar", icone: "revisar" },
  { chave: "ouvir", href: "/ouvir", rotulo: "Ouvir", icone: "fone" },
];

export function NavInferior({ ativa }: { ativa: Aba }) {
  return (
    <nav
      className="sticky bottom-0 z-10 grid h-[72px] shrink-0 grid-cols-5 border-t border-trilho bg-superficie pb-[env(safe-area-inset-bottom)]"
      style={{ minHeight: "calc(72px + env(safe-area-inset-bottom))" }}
      aria-label="Navegação principal"
    >
      {ABAS.map((a) => (
        <Link
          key={a.chave}
          href={a.href}
          aria-current={a.chave === ativa ? "page" : undefined}
          className={`flex flex-col items-center justify-center gap-1 text-[11px] ${
            a.chave === ativa ? "font-semibold text-acento" : "text-sec"
          }`}
        >
          <Icone nome={a.icone} tamanho={22} />
          {a.rotulo}
        </Link>
      ))}
    </nav>
  );
}

export function Tela({ children, aba, className = "" }: { children: ReactNode; aba?: Aba; className?: string }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <main className={`flex flex-1 flex-col gap-3 px-5 pb-4 pt-6 ${className}`} style={{ paddingTop: "max(24px, env(safe-area-inset-top))" }}>
        {children}
      </main>
      {aba && <NavInferior ativa={aba} />}
    </div>
  );
}

/** Barra fina de progresso (0 a 1). */
export function BarraFina({ fracao, clara = false }: { fracao: number; clara?: boolean }) {
  return (
    <span className={`mt-0.5 block h-1.5 rounded-full ${clara ? "bg-navy-medio" : "bg-borda-suave"}`}>
      <span className={`block h-1.5 rounded-full ${clara ? "bg-white" : "bg-tinta"}`} style={{ width: `${Math.round(fracao * 100)}%` }} />
    </span>
  );
}

export function Cartao({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`flex flex-col rounded-[20px] bg-superficie p-4 ${className}`}>{children}</section>;
}

export function BotaoIcone({ href, onClick, rotulo, icone }: { href?: string; onClick?: () => void; rotulo: string; icone: NomeIcone }) {
  const cls = "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-superficie text-tinta";
  if (href)
    return (
      <Link href={href} aria-label={rotulo} className={cls}>
        <Icone nome={icone} />
      </Link>
    );
  return (
    <button type="button" onClick={onClick} aria-label={rotulo} className={cls}>
      <Icone nome={icone} />
    </button>
  );
}

export function Cabecalho({ voltar, sobretitulo, titulo, icone = "voltar", direita }: { voltar: string; sobretitulo?: string; titulo: string; icone?: NomeIcone; direita?: ReactNode }) {
  return (
    <header className="flex items-center gap-3">
      <BotaoIcone href={voltar} rotulo={icone === "fechar" ? "Fechar" : "Voltar"} icone={icone} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {sobretitulo && <span className="truncate text-xs text-sec">{sobretitulo}</span>}
        <h1 className="font-titulo text-[22px] font-bold leading-tight">{titulo}</h1>
      </div>
      {direita}
    </header>
  );
}

export function BarraProgresso({ valor, total, className = "" }: { valor: number; total: number; className?: string }) {
  const pct = total ? Math.min(100, Math.round((valor / total) * 100)) : 0;
  return (
    <div className={`h-1.5 rounded-full bg-trilho ${className}`} role="progressbar" aria-valuenow={valor} aria-valuemax={total}>
      <div className="h-1.5 rounded-full bg-tinta transition-[width] duration-300" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Carregando() {
  return (
    <div className="flex min-h-dvh flex-col gap-3 px-5 pt-6" aria-busy="true">
      <div className="h-8 w-2/3 animate-pulse rounded-lg bg-borda-suave" />
      <div className="h-40 animate-pulse rounded-[20px] bg-superficie" />
      <div className="h-28 animate-pulse rounded-[20px] bg-superficie" />
    </div>
  );
}

// --- Botões ---------------------------------------------------------------------

export function BotaoPrimario({ children, onClick, href, disabled, className = "" }: { children: ReactNode; onClick?: () => void; href?: string; disabled?: boolean; className?: string }) {
  const cls = `flex h-[52px] items-center justify-center gap-2 rounded-2xl bg-acento px-4 text-base font-semibold text-white disabled:opacity-50 ${className}`;
  if (href)
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cls}>
      {children}
    </button>
  );
}

export function BotaoSecundario({ children, onClick, href, disabled, className = "" }: { children: ReactNode; onClick?: () => void; href?: string; disabled?: boolean; className?: string }) {
  const cls = `flex h-[52px] items-center justify-center gap-2 rounded-2xl border border-borda bg-superficie px-4 text-[15px] font-semibold text-tinta disabled:opacity-50 ${className}`;
  if (href)
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cls}>
      {children}
    </button>
  );
}

/** Botão que troca a velocidade da voz do app: normal → devagar → bem devagar. */
export function VelocidadeVoz() {
  const v = useVelocidade();
  const proxima = VELOCIDADES[(VELOCIDADES.indexOf(v) + 1) % VELOCIDADES.length];
  return (
    <button
      type="button"
      onClick={() => {
        definirVelocidade(proxima);
        falar(proxima === "normal" ? "Normal speed." : "Slower.");
      }}
      aria-label={`Velocidade da voz: ${NOME_VELOCIDADE[v]}. Toque para mudar.`}
      className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium ${v === "normal" ? "border border-borda bg-superficie text-tinta" : "border border-tinta bg-tinta text-white"}`}
    >
      <Icone nome={v === "normal" ? "som" : "somBaixo"} tamanho={14} />
      Voz {NOME_VELOCIDADE[v]}
    </button>
  );
}

export function BotoesOuvir({ texto, compacto = false }: { texto: string; compacto?: boolean }) {
  const cls = "flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-borda bg-superficie text-sm font-semibold text-tinta active:bg-fundo";
  return (
    <div className="flex gap-2">
      <button type="button" className={cls} onClick={() => falar(texto)}>
        <Icone nome="som" tamanho={18} />
        {compacto ? "Ouvir" : "Ouvir (britânico)"}
      </button>
      <button type="button" className={cls} onClick={() => falar(texto, true)}>
        <Icone nome="somBaixo" tamanho={18} />
        Devagar
      </button>
    </div>
  );
}

export function Chip({ ativo, children, onClick, feito }: { ativo?: boolean; children: ReactNode; onClick?: () => void; feito?: boolean }) {
  const cls = ativo
    ? "bg-tinta text-white font-semibold"
    : feito
      ? "bg-navy-suave text-tinta"
      : "bg-superficie text-tinta border border-borda";
  return (
    <button type="button" onClick={onClick} className={`min-h-8 rounded-full px-2.5 py-1.5 text-xs ${cls}`} aria-pressed={ativo}>
      {children}
    </button>
  );
}

// --- Frase ------------------------------------------------------------------------

/** Frase-alvo: inglês em cima, português embaixo, pronúncia abaixo. */
/** Como se fala (escrito do jeito que o Diogo ensina: como um brasileiro leria). */
export function Pronuncia({ texto, claro = false, className = "" }: { texto?: string; claro?: boolean; className?: string }) {
  if (!texto) return null;
  return (
    <span className={`text-sm ${claro ? "text-sobre-navy" : "text-sec"} ${className}`}>
      Fala-se: <span className={`font-semibold ${claro ? "text-white" : "text-acento"}`}>{texto}</span>
    </span>
  );
}

export function FraseAlvo({ en, pt, pron, grande = false }: { en: string; pt: string; pron?: string; grande?: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <span className={`${grande ? "text-lg" : "text-[17px]"} font-semibold leading-snug`} lang="en-GB">
        {en}
      </span>
      {pron && <Pronuncia texto={pron} />}
      <span className="text-sm text-sec">{pt}</span>
    </div>
  );
}

// --- Microfone ----------------------------------------------------------------------

export function BotaoMicrofone({
  estado,
  onClick,
  tamanho = "grande",
  rotulo,
}: {
  estado: "parado" | "ouvindo" | "processando";
  onClick: () => void;
  tamanho?: "grande" | "medio";
  rotulo: string;
}) {
  const dim = tamanho === "grande" ? "h-[88px] w-[88px]" : "h-14 w-14";
  const bg = estado === "ouvindo" ? "bg-acento mic-ouvindo" : "bg-tinta";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={estado === "processando"}
      aria-label={rotulo}
      className={`${dim} ${bg} flex shrink-0 items-center justify-center rounded-full text-white transition-colors disabled:opacity-60`}
    >
      {estado === "processando" ? (
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/40 border-t-white" />
      ) : (
        <Icone nome="mic" tamanho={tamanho === "grande" ? 36 : 24} />
      )}
    </button>
  );
}

/** Campo para digitar a frase quando o microfone não funciona. */
export function DigitarFrase({ onEnviar, desabilitado }: { onEnviar: (texto: string) => void; desabilitado?: boolean }) {
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState("");
  if (!aberto)
    return (
      <button type="button" onClick={() => setAberto(true)} className="mx-auto flex min-h-11 items-center gap-1.5 px-3 text-[13px] text-sec underline-offset-2 hover:underline">
        <Icone nome="teclado" tamanho={16} />
        Prefiro digitar
      </button>
    );
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (texto.trim()) {
          onEnviar(texto.trim());
          setTexto("");
        }
      }}
    >
      <input
        autoFocus
        lang="en-GB"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Escreva em inglês…"
        autoCapitalize="sentences"
        autoCorrect="off"
        spellCheck={false}
        className="h-11 min-w-0 flex-1 rounded-xl border border-borda bg-superficie px-3 text-[15px] outline-none focus:border-tinta"
      />
      <button type="submit" disabled={desabilitado || !texto.trim()} className="h-11 rounded-xl bg-tinta px-4 text-sm font-semibold text-white disabled:opacity-50">
        Corrigir
      </button>
    </form>
  );
}

// --- Feedback da correção -------------------------------------------------------------

export function tituloNota(nota: number, correta: boolean): string {
  if (correta && nota >= 9) return "Excelente!";
  if (correta) return "Muito bem";
  if (nota >= 6) return "Quase lá";
  if (nota >= 3) return "Vamos ajustar";
  return "Tente de novo";
}

export function FeedbackFala({ av, disse }: { av: Avaliacao; disse: string }) {
  const partes = partesDestacadas(av.forma_certa, av.correta ? [] : av.destaques);
  return (
    <Cartao className="aparecer gap-3 p-[18px]">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[15px] font-semibold">
          {av.correta && <Icone nome="check" tamanho={18} className="text-ok" />}
          {tituloNota(av.nota, av.correta)}
        </span>
        <span className={`text-[13px] font-semibold ${av.correta ? "text-ok" : "text-acento"}`}>{av.nota} / 10</span>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs text-sec">Você disse</span>
        <span className={`text-[15px] text-sec ${av.correta ? "" : "line-through"}`} lang="en-GB">
          {disse}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs text-sec">Forma certa</span>
        <span className="text-base font-semibold leading-snug" lang="en-GB">
          {partes.map((p, i) =>
            p.destaque ? (
              <span key={i} className="text-acento">
                {p.texto}
              </span>
            ) : (
              <span key={i}>{p.texto}</span>
            ),
          )}
        </span>
      </div>
      <div className="rounded-xl bg-fundo px-3 py-2.5 text-[13px] leading-relaxed">{av.porque}</div>
      {av.aviso_transcricao && (
        <div className="flex gap-2 rounded-xl bg-acento-suave px-3 py-2.5 text-[13px] leading-relaxed text-acento-escuro">
          <Icone nome="alerta" tamanho={16} className="mt-0.5 shrink-0" />
          <span>{av.aviso_transcricao}</span>
        </div>
      )}
      {av.aceitavel_tambem.filter((a) => a && a !== av.forma_certa).length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-xs text-sec">Também pode dizer</span>
          {av.aceitavel_tambem
            .filter((a) => a && a !== av.forma_certa)
            .map((a) => (
              <span key={a} className="text-sm" lang="en-GB">
                {a}
              </span>
            ))}
        </div>
      )}
    </Cartao>
  );
}

// --- Utilidades -------------------------------------------------------------------------

/** Conta o tempo de estudo na tela (para a sessão do dia), também ao fechar ou trocar de app. */
export function useCronometro(aoSair: (segundos: number) => void) {
  useEffect(() => {
    let inicio = Date.now();
    const registrar = () => {
      aoSair(Math.round((Date.now() - inicio) / 1000));
      inicio = Date.now();
    };
    const aoMudarVisibilidade = () => {
      if (document.visibilityState === "hidden") registrar();
      else inicio = Date.now();
    };
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    return () => {
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      if (document.visibilityState !== "hidden") registrar();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
