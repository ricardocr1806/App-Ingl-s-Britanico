import { Suspense } from "react";
import { Carregando } from "@/components/ui";
import { Ouvir } from "./ouvir";

export default function Page() {
  return (
    <Suspense fallback={<Carregando />}>
      <Ouvir />
    </Suspense>
  );
}
