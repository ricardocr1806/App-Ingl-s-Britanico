import { Suspense } from "react";
import { Carregando } from "@/components/ui";
import { Revisar } from "./revisar";

export default function Page() {
  return (
    <Suspense fallback={<Carregando />}>
      <Revisar />
    </Suspense>
  );
}
