import { Suspense } from "react";
import { Carregando } from "@/components/ui";
import { Praticar } from "./praticar";

export default function Page() {
  return (
    <Suspense fallback={<Carregando />}>
      <Praticar />
    </Suspense>
  );
}
