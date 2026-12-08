import { Suspense } from "react";
import { Carregando } from "@/components/ui";
import { Aulas } from "./aulas";

export default function Page() {
  return (
    <Suspense fallback={<Carregando />}>
      <Aulas />
    </Suspense>
  );
}
