import { Suspense } from "react";
import { Carregando } from "@/components/ui";
import { Hoje } from "./hoje";

export default function Page() {
  return (
    <Suspense fallback={<Carregando />}>
      <Hoje />
    </Suspense>
  );
}
