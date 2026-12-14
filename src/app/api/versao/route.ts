import { connection } from "next/server";

/** Versão publicada no servidor (o app compara com a dele e recarrega se mudou). */
export async function GET() {
  await connection();
  return Response.json({ versao: process.env.VERSAO_APP ?? "" }, { headers: { "Cache-Control": "no-store" } });
}
