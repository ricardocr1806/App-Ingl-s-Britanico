"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useDB } from "@/lib/store";
import { BLOCOS } from "@/lib/conteudo";
import { blocoAtual, itensInteragirBloco } from "@/lib/treino";
import { TreinoFala } from "@/components/TreinoFala";

export function Interagir() {
  const db = useDB();
  const params = useSearchParams();
  const bloco = BLOCOS.find((b) => b.id === Number(params.get("bloco"))) ?? blocoAtual(db);
  const [itens] = useState(() => {
    const todos = itensInteragirBloco(bloco);
    // Começa pelas perguntas que ainda não acertou.
    const pend = todos.filter((it) => !db.progresso.interagirFeitas.includes(it.id));
    const feitos = todos.filter((it) => db.progresso.interagirFeitas.includes(it.id));
    return [...pend, ...feitos];
  });
  return (
    <TreinoFala
      modo="interagir"
      itens={itens}
      voltar="/falar"
      titulo={`Interagir · Bloco ${String(bloco.id).padStart(2, "0")}`}
      proximo={{ href: `/conversar?bloco=${bloco.id}`, rotulo: "Agora: Conversar" }}
    />
  );
}
