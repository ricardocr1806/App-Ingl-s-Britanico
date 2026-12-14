import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Marca de cada publicação: o app compara com /api/versao e recarrega sozinho quando há versão nova.
  env: { VERSAO_APP: process.env.VERSAO_APP ?? "dev" },
  // Sem Cache Components: o Cloudflare Workers (OpenNext) ainda não os suporta.
  turbopack: {
    // Raiz fixa no projeto (evita usar um package-lock.json solto na pasta pessoal).
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
