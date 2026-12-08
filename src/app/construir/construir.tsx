"use client";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { marcarPasso, marcarTemaEstudado, useDB } from "@/lib/store";
import { BLOCOS } from "@/lib/conteudo";
import { hoje } from "@/lib/datas";
import { itensConstruirBloco, itensConstruirHoje, itensDoTema, treinoDeHoje } from "@/lib/treino";
import { TreinoFala } from "@/components/TreinoFala";

export function Construir() {
  const db = useDB();
  const params = useSearchParams();
  const ehHoje = params.get("hoje") === "1";
  const tema = params.get("tema"); // `${aulaId}:${n}`
  const blocoId = Number(params.get("bloco"));

  // Os itens são fixados ao abrir a sessão.
  const [itens] = useState(() => {
    if (tema) {
      const [aulaId, n] = tema.split(":");
      const aula = db.aulas.find((a) => a.id === aulaId);
      const t = aula?.temas.find((x) => x.n === Number(n));
      return aula && t ? itensDoTema(aula, t) : [];
    }
    const bloco = BLOCOS.find((b) => b.id === blocoId);
    if (bloco) return itensConstruirBloco(bloco);
    return itensConstruirHoje(db, hoje());
  });

  const voltar = useMemo(() => {
    if (tema) {
      const [aulaId, n] = tema.split(":");
      return `/aula?id=${encodeURIComponent(aulaId)}&tema=${n}${ehHoje ? "&hoje=1" : ""}`;
    }
    return blocoId ? "/falar" : "/";
  }, [tema, blocoId, ehHoje]);

  const ehTreinoDoDia = ehHoje || (!tema && !blocoId);
  const proximo = ehTreinoDoDia ? treinoDeHoje(db, hoje()).find((p) => !p.feito && p.chave !== "construir") : undefined;

  return (
    <TreinoFala
      modo="construir"
      itens={itens}
      voltar={ehTreinoDoDia && !tema ? "/" : voltar}
      aoConcluir={() => {
        if (tema) {
          const [aulaId, n] = tema.split(":");
          marcarTemaEstudado(aulaId, Number(n));
        }
        if (ehTreinoDoDia) marcarPasso("construir");
      }}
      proximo={proximo ? { href: proximo.href, rotulo: `Próximo: ${proximo.titulo}` } : { href: "/", rotulo: "Voltar para Hoje" }}
    />
  );
}
