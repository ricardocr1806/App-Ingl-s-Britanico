import { Suspense } from "react";
import { Carregando } from "@/components/ui";
import { NovaAula } from "./nova";

export default function Page() {
  return (
    <Suspense fallback={<Carregando />}>
      <NovaAula />
    </Suspense>
  );
}
