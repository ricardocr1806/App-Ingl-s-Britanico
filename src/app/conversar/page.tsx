import { Suspense } from "react";
import { Carregando } from "@/components/ui";
import { Conversar } from "./conversar";

export default function Page() {
  return (
    <Suspense fallback={<Carregando />}>
      <Conversar />
    </Suspense>
  );
}
