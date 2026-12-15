"use client";
// Uma sessão da trilha (10 itens): entender, repetir ou falar, com o filtro da URL
// (aula, parte, assunto, tipo). "etapa=auto" segue a ordem crescente sozinho.
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Etapa } from "@/lib/tipos";
import { marcarPasso, useDB } from "@/lib/store";
import { hoje } from "@/lib/datas";
import { treinoDeHoje } from "@/lib/treino";
import { catalogo, descreverFiltro, ETAPAS, filtrar, filtroDeParams, paramsDeFiltro, proximaSessao } from "@/lib/catalogo";
import { TreinoFala } from "@/components/TreinoFala";
import { TreinoSignificado } from "@/components/TreinoSignificado";

export function Praticar() {
  const params = useSearchParams();
  // Cada URL (inclusive "continuar") monta uma sessão nova.
  return <Sessao key={params.toString()} params={params} />;
}

function Sessao({ params }: { params: URLSearchParams }) {
  const db = useDB();
  const filtro = filtroDeParams(params);
  const ehHoje = params.get("hoje") === "1";
  const pedida = params.get("etapa");
  const etapaPedida: Etapa | "auto" = ETAPAS.some((e) => e.id === pedida) ? (pedida as Etapa) : "auto";
  const n = Number(params.get("n")) || undefined;
  const volta = params.get("volta") || (ehHoje ? "/" : "/estudar");
  const rodada = Number(params.get("r")) || 0;

  // A sessão é fixada ao abrir.
  const [sessao] = useState(() => proximaSessao(db, filtrar(catalogo(db), filtro), etapaPedida, n));
  const etapa = ETAPAS.find((e) => e.id === sessao.etapa)!;
  const titulo = `${etapa.nome} · ${descreverFiltro(db, filtro)}`;

  const proximoHoje = ehHoje ? treinoDeHoje(db, hoje()).find((p) => !p.feito && p.chave !== "construir") : undefined;
  const continuar = `/praticar${paramsDeFiltro(filtro, { etapa: etapaPedida === "auto" ? undefined : etapaPedida, volta, r: rodada + 1 })}`;
  const proximo = ehHoje
    ? proximoHoje
      ? { href: proximoHoje.href, rotulo: `Próximo: ${proximoHoje.titulo}` }
      : { href: "/", rotulo: "Voltar para Hoje" }
    : { href: continuar, rotulo: etapaPedida === "auto" ? "Continuar a trilha" : `Mais ${etapa.nome.toLowerCase()}` };
  const aoConcluir = ehHoje ? () => marcarPasso("construir") : undefined;

  if (sessao.etapa === "entender")
    return <TreinoSignificado itens={sessao.itens} voltar={volta} titulo={titulo} tipoRegistro="entender" aoConcluir={aoConcluir} proximo={proximo} />;
  return (
    <TreinoFala
      modo={sessao.etapa === "repetir" ? "repetir" : "construir"}
      itens={sessao.itens}
      voltar={volta}
      titulo={titulo}
      tipoRegistro={sessao.etapa}
      aoConcluir={aoConcluir}
      proximo={proximo}
    />
  );
}
