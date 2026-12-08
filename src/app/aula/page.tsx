import { Suspense } from "react";
import { Carregando } from "@/components/ui";
import { AulaTela } from "./aula";

export default function Page() {
  return (
    <Suspense fallback={<Carregando />}>
      <AulaTela />
    </Suspense>
  );
}
