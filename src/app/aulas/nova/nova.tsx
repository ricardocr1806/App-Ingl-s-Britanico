"use client";
// Adicionar aula: upload (foto, PDF ou print) → IA → prévia editável → salvar.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Aula, Tema } from "@/lib/tipos";
import type { AulaImportada } from "@/lib/schemas";
import { salvarAula, useDB } from "@/lib/store";
import { hoje } from "@/lib/datas";
import { iaDisponivel } from "@/lib/ia-cliente";
import { Icone } from "@/components/Icone";
import { BotaoPrimario, BotaoSecundario, Cabecalho, Cartao } from "@/components/ui";

const LIMITE_BYTES = 4 * 1024 * 1024;

/** Reduz fotos grandes para caber no envio (máx. 1600 px, JPEG). */
async function prepararImagem(f: File): Promise<File> {
  if (!f.type.startsWith("image/") || f.type === "image/gif") return f;
  try {
    const bmp = await createImageBitmap(f);
    const escala = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    if (escala === 1 && f.size < 900_000 && ["image/jpeg", "image/png", "image/webp"].includes(f.type)) return f;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * escala);
    canvas.height = Math.round(bmp.height * escala);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    if (!blob) return f;
    return new File([blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return f;
  }
}

function paraAula(r: AulaImportada, extra: { professor: string; data: string; arquivos: string[] }): Aula {
  const data = /^\d{4}-\d{2}-\d{2}$/.test(r.data) ? r.data : extra.data;
  const limpar = (s: string) => s.trim();
  return {
    id: `aula-${data}-${Math.random().toString(36).slice(2, 7)}`,
    professor: limpar(r.professor) || extra.professor,
    data,
    titulo: limpar(r.titulo) || "Aula",
    origem: "importada",
    origem_arquivo: extra.arquivos.join(", "),
    criada_em: new Date().toISOString(),
    temas: r.temas.map((t, i) => ({
      n: i + 1,
      titulo: t.titulo,
      insight: t.insight,
      vocab: t.vocab.map((v) => ({ en: v.en, pt: v.pt, pron: v.pron || undefined })),
      frases: t.frases.map((f) => ({ en: f.en, pt: f.pt, pron: f.pron || undefined })),
      completar: t.completar && t.completar.modelo.includes("___") && t.completar.opcoes.length ? t.completar : null,
      pratica: t.pratica,
      correcoes: t.correcoes,
    })),
  };
}

export function NovaAula() {
  useDB(); // garante que o banco foi carregado
  const router = useRouter();
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [professor, setProfessor] = useState("Diogo");
  const [data, setData] = useState(hoje());
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aula, setAula] = useState<Aula | null>(null);
  const [ia, setIa] = useState<boolean | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    iaDisponivel().then(setIa);
  }, []);

  async function adicionarArquivos(lista: FileList | null) {
    if (!lista) return;
    const preparados = await Promise.all(Array.from(lista).map(prepararImagem));
    setArquivos((a) => [...a, ...preparados]);
    setErro(null);
  }

  const total = arquivos.reduce((s, f) => s + f.size, 0);

  async function enviar() {
    if (!arquivos.length) return;
    if (total > LIMITE_BYTES) {
      setErro("Os arquivos passam de 4 MB. Envie menos páginas por vez ou um PDF menor.");
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      const form = new FormData();
      arquivos.forEach((f) => form.append("arquivos", f));
      form.append("professor", professor);
      form.append("data", data);
      const r = await fetch("/api/importar-aula", { method: "POST", body: form });
      const j = await r.json().catch(() => ({ erro: "Resposta inválida do servidor." }));
      if (!r.ok) throw new Error(j.erro ?? `Erro ${r.status}`);
      setAula(paraAula(j.aula as AulaImportada, { professor, data, arquivos: j.arquivos ?? [] }));
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não consegui importar a aula.");
    } finally {
      setEnviando(false);
    }
  }

  function manual() {
    setAula({
      id: `aula-${data}-${Math.random().toString(36).slice(2, 7)}`,
      professor,
      data,
      titulo: "",
      origem: "importada",
      criada_em: new Date().toISOString(),
      temas: [{ n: 1, titulo: "", insight: "", frases: [{ en: "", pt: "" }], vocab: [] }],
    });
  }

  if (aula) {
    return (
      <Previa
        aula={aula}
        aoMudar={setAula}
        aoVoltar={() => setAula(null)}
        aoSalvar={(a) => {
          salvarAula(a);
          router.push(`/aula?id=${encodeURIComponent(a.id)}`);
        }}
      />
    );
  }

  return (
    <div className="flex min-h-dvh flex-col gap-3.5 p-5" style={{ paddingTop: "max(20px, env(safe-area-inset-top))" }}>
      <Cabecalho voltar="/aulas" sobretitulo="Minhas aulas" titulo="Adicionar aula" />

      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={enviando}
        className="flex flex-col items-center gap-2 rounded-[20px] border-2 border-dashed border-tracejado bg-superficie p-6 text-center"
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-acento text-white">
          <Icone nome="upload" tamanho={24} />
        </span>
        <span className="text-base font-semibold">Escolher foto, PDF ou print</span>
        <span className="text-[13px] text-sec">Pode enviar várias fotos da mesma aula.</span>
      </button>
      <input
        ref={input}
        type="file"
        multiple
        accept="image/*,application/pdf"
        className="hidden"
        onChange={(e) => {
          adicionarArquivos(e.target.files);
          e.target.value = "";
        }}
      />

      {arquivos.length > 0 && (
        <Cartao className="gap-0 p-0">
          {arquivos.map((f, i) => (
            <div key={i} className="flex items-center gap-3 border-b border-borda-suave px-4 py-2.5 last:border-0">
              <span className="min-w-0 flex-1 truncate text-sm">{f.name}</span>
              <span className="text-xs text-sec">{Math.round(f.size / 1024)} KB</span>
              <button type="button" aria-label={`Remover ${f.name}`} onClick={() => setArquivos(arquivos.filter((_, k) => k !== i))} className="flex h-9 w-9 items-center justify-center text-sec">
                <Icone nome="fechar" tamanho={16} />
              </button>
            </div>
          ))}
        </Cartao>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <Campo rotulo="Professor" valor={professor} aoMudar={setProfessor} />
        <label className="flex flex-col gap-1 text-xs text-sec">
          Data da aula
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} className="h-11 rounded-xl border border-borda bg-superficie px-3 text-[15px] text-tinta" />
        </label>
      </div>

      {ia === false && (
        <div className="flex gap-2 rounded-xl bg-acento-suave px-3 py-2.5 text-[13px] leading-relaxed text-acento-escuro">
          <Icone nome="alerta" tamanho={16} className="mt-0.5 shrink-0" />
          <span>A IA não está configurada no servidor (falta a ANTHROPIC_API_KEY). Você ainda pode criar a aula à mão.</span>
        </div>
      )}
      {erro && <div className="rounded-xl bg-acento-suave px-3 py-2.5 text-[13px] text-acento-escuro">{erro}</div>}
      {enviando && (
        <Cartao className="flex-row items-center gap-3">
          <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-borda border-t-acento" />
          <span className="text-sm text-sec">Lendo a aula, corrigindo o rascunho e montando os temas… pode levar até 1 minuto.</span>
        </Cartao>
      )}

      <div className="mt-auto flex flex-col gap-2.5">
        <BotaoPrimario onClick={enviar} disabled={!arquivos.length || enviando || ia === false}>
          Transformar em aula
        </BotaoPrimario>
        <BotaoSecundario onClick={manual} disabled={enviando}>
          Criar à mão
        </BotaoSecundario>
      </div>
    </div>
  );
}

// --- Prévia editável ---------------------------------------------------------------

function Previa({ aula, aoMudar, aoVoltar, aoSalvar }: { aula: Aula; aoMudar: (a: Aula) => void; aoVoltar: () => void; aoSalvar: (a: Aula) => void }) {
  const setTema = (i: number, t: Tema) => aoMudar({ ...aula, temas: aula.temas.map((x, k) => (k === i ? t : x)) });
  const valida = aula.titulo.trim() && aula.temas.some((t) => (t.frases ?? []).some((f) => f.en.trim() && f.pt.trim()) || (t.vocab ?? []).some((v) => v.en.trim()));
  const totalFrases = aula.temas.reduce((s, t) => s + (t.frases?.length ?? 0) + (t.vocab?.length ?? 0), 0);

  function limpa(a: Aula): Aula {
    return {
      ...a,
      titulo: a.titulo.trim(),
      temas: a.temas
        .map((t, i) => ({
          ...t,
          n: i + 1,
          titulo: t.titulo.trim() || `Tema ${i + 1}`,
          frases: (t.frases ?? []).filter((f) => f.en.trim() && f.pt.trim()).map((f) => ({ en: f.en.trim(), pt: f.pt.trim(), pron: f.pron?.trim() || undefined })),
          vocab: (t.vocab ?? []).filter((v) => v.en.trim() && v.pt.trim()).map((v) => ({ en: v.en.trim(), pt: v.pt.trim(), pron: v.pron?.trim() || undefined })),
        }))
        .filter((t) => t.frases.length || t.vocab.length || t.insight.trim()),
    };
  }

  return (
    <div className="flex min-h-dvh flex-col gap-3 p-5" style={{ paddingTop: "max(20px, env(safe-area-inset-top))" }}>
      <header className="flex items-center gap-3">
        <button type="button" onClick={aoVoltar} aria-label="Voltar" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-superficie">
          <Icone nome="voltar" />
        </button>
        <div className="flex flex-col">
          <span className="text-xs text-sec">Prévia · revise antes de salvar</span>
          <h1 className="font-titulo text-[22px] font-bold">Nova aula</h1>
        </div>
      </header>

      <Cartao className="gap-2.5">
        <Campo rotulo="Título" valor={aula.titulo} aoMudar={(v) => aoMudar({ ...aula, titulo: v })} />
        <div className="grid grid-cols-2 gap-2.5">
          <Campo rotulo="Professor" valor={aula.professor} aoMudar={(v) => aoMudar({ ...aula, professor: v })} />
          <label className="flex flex-col gap-1 text-xs text-sec">
            Data
            <input type="date" value={aula.data} onChange={(e) => aoMudar({ ...aula, data: e.target.value })} className="h-11 rounded-xl border border-borda bg-superficie px-3 text-[15px] text-tinta" />
          </label>
        </div>
        <span className="text-xs text-sec">
          {aula.temas.length} {aula.temas.length === 1 ? "tema" : "temas"} · {totalFrases} frases e palavras viram cartões de revisão
        </span>
      </Cartao>

      {aula.temas.map((t, i) => (
        <EditorTema
          key={i}
          tema={t}
          numero={i + 1}
          aoMudar={(nt) => setTema(i, nt)}
          aoRemover={aula.temas.length > 1 ? () => aoMudar({ ...aula, temas: aula.temas.filter((_, k) => k !== i) }) : undefined}
        />
      ))}

      <BotaoSecundario onClick={() => aoMudar({ ...aula, temas: [...aula.temas, { n: aula.temas.length + 1, titulo: "", insight: "", frases: [{ en: "", pt: "" }], vocab: [] }] })}>
        <Icone nome="mais" tamanho={18} /> Adicionar tema
      </BotaoSecundario>

      <div className="sticky bottom-0 -mx-5 bg-fundo px-5 pb-5 pt-2">
        <BotaoPrimario onClick={() => aoSalvar(limpa(aula))} disabled={!valida} className="w-full">
          <Icone nome="check" /> Salvar aula
        </BotaoPrimario>
      </div>
    </div>
  );
}

function EditorTema({ tema, numero, aoMudar, aoRemover }: { tema: Tema; numero: number; aoMudar: (t: Tema) => void; aoRemover?: () => void }) {
  const frases = tema.frases ?? [];
  const vocab = tema.vocab ?? [];
  return (
    <details open={numero <= 2} className="rounded-[20px] bg-superficie p-4">
      <summary className="flex cursor-pointer list-none items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-suave text-xs font-semibold">{numero}</span>
        <span className="min-w-0 flex-1 truncate font-semibold">{tema.titulo || "Tema sem título"}</span>
        <span className="text-xs text-sec">{frases.length + vocab.length}</span>
      </summary>
      <div className="mt-3 flex flex-col gap-2.5">
        <Campo rotulo="Título do tema" valor={tema.titulo} aoMudar={(v) => aoMudar({ ...tema, titulo: v })} />
        <label className="flex flex-col gap-1 text-xs text-sec">
          Insight
          <textarea value={tema.insight} onChange={(e) => aoMudar({ ...tema, insight: e.target.value })} rows={3} className="rounded-xl border border-borda bg-superficie px-3 py-2 text-sm text-tinta" />
        </label>

        {(tema.correcoes?.length ?? 0) > 0 && (
          <div className="flex flex-col gap-1.5 rounded-xl bg-acento-suave p-3 text-[13px]">
            <span className="font-semibold text-acento-escuro">Correções do rascunho</span>
            {tema.correcoes!.map((c, k) => (
              <span key={k}>
                <span className="line-through">{c.original}</span> → <b lang="en-GB">{c.corrigido}</b>
                <span className="block text-xs text-sec">{c.porque}</span>
              </span>
            ))}
          </div>
        )}

        <span className="pt-1 text-xs font-semibold uppercase tracking-wide text-sec">Frases</span>
        {frases.map((f, k) => (
          <ParEditavel
            key={k}
            en={f.en}
            pt={f.pt}
            pron={f.pron}
            aoMudar={(nf) => aoMudar({ ...tema, frases: frases.map((x, j) => (j === k ? nf : x)) })}
            aoRemover={() => aoMudar({ ...tema, frases: frases.filter((_, j) => j !== k) })}
          />
        ))}
        <button type="button" onClick={() => aoMudar({ ...tema, frases: [...frases, { en: "", pt: "" }] })} className="flex h-10 items-center gap-1 self-start text-[13px] font-semibold text-sec">
          <Icone nome="mais" tamanho={15} /> frase
        </button>

        {vocab.length > 0 && <span className="pt-1 text-xs font-semibold uppercase tracking-wide text-sec">Vocabulário</span>}
        {vocab.map((v, k) => (
          <ParEditavel
            key={k}
            en={v.en}
            pt={v.pt}
            pron={v.pron}
            aoMudar={(nv) => aoMudar({ ...tema, vocab: vocab.map((x, j) => (j === k ? nv : x)) })}
            aoRemover={() => aoMudar({ ...tema, vocab: vocab.filter((_, j) => j !== k) })}
          />
        ))}
        <button type="button" onClick={() => aoMudar({ ...tema, vocab: [...vocab, { en: "", pt: "" }] })} className="flex h-10 items-center gap-1 self-start text-[13px] font-semibold text-sec">
          <Icone nome="mais" tamanho={15} /> palavra
        </button>

        {tema.completar && (
          <div className="rounded-xl bg-fundo p-3 text-[13px]">
            <span className="font-semibold">Complete com a sua vida: </span>
            <span lang="en-GB">{tema.completar.modelo}</span>
            <span className="block text-xs text-sec">{tema.completar.opcoes.map((o) => o.en).join(" · ")}</span>
          </div>
        )}

        {aoRemover && (
          <button type="button" onClick={aoRemover} className="flex h-10 items-center gap-1.5 self-end text-[13px] font-semibold text-acento">
            <Icone nome="lixeira" tamanho={15} /> Remover tema
          </button>
        )}
      </div>
    </details>
  );
}

function ParEditavel({ en, pt, pron, aoMudar, aoRemover }: { en: string; pt: string; pron?: string; aoMudar: (v: { en: string; pt: string; pron?: string }) => void; aoRemover: () => void }) {
  const cls = "h-10 w-full rounded-lg border border-borda bg-superficie px-2.5 text-sm text-tinta";
  return (
    <div className="flex gap-2 rounded-xl border border-borda-suave p-2">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <input value={en} onChange={(e) => aoMudar({ en: e.target.value, pt, pron })} placeholder="Inglês" lang="en-GB" className={`${cls} font-semibold`} />
        <input value={pt} onChange={(e) => aoMudar({ en, pt: e.target.value, pron })} placeholder="Português" className={cls} />
        <input value={pron ?? ""} onChange={(e) => aoMudar({ en, pt, pron: e.target.value })} placeholder="Pronúncia (opcional)" className={`${cls} text-xs`} />
      </div>
      <button type="button" onClick={aoRemover} aria-label="Remover" className="flex w-9 items-start justify-center pt-2.5 text-sec">
        <Icone nome="lixeira" tamanho={16} />
      </button>
    </div>
  );
}

function Campo({ rotulo, valor, aoMudar }: { rotulo: string; valor: string; aoMudar: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-sec">
      {rotulo}
      <input value={valor} onChange={(e) => aoMudar(e.target.value)} className="h-11 rounded-xl border border-borda bg-superficie px-3 text-[15px] text-tinta" />
    </label>
  );
}
