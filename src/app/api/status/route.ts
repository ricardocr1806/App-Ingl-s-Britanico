import { connection } from "next/server";
import { iaConfigurada } from "@/lib/ia-servidor";

export async function GET() {
  await connection(); // lê a variável de ambiente a cada pedido, não no build
  return Response.json({ ia: iaConfigurada() });
}
