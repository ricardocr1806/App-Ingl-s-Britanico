import { Suspense } from "react";
import { Carregando } from "@/components/ui";
import { Construir } from "./construir";

export default function Page() {
  return (
    <Suspense fallback={<Carregando />}>
      <Construir />
    </Suspense>
  );
}
