import { Suspense } from "react";
import { Carregando } from "@/components/ui";
import { Falar } from "./falar";

export default function Page() {
  return (
    <Suspense fallback={<Carregando />}>
      <Falar />
    </Suspense>
  );
}
