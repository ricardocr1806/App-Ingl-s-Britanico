import { Suspense } from "react";
import { Carregando } from "@/components/ui";
import { Estudar } from "./estudar";

export default function Page() {
  return (
    <Suspense fallback={<Carregando />}>
      <Estudar />
    </Suspense>
  );
}
