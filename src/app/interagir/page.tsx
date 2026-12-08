import { Suspense } from "react";
import { Carregando } from "@/components/ui";
import { Interagir } from "./interagir";

export default function Page() {
  return (
    <Suspense fallback={<Carregando />}>
      <Interagir />
    </Suspense>
  );
}
