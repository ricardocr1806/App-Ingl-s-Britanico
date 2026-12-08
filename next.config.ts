import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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

// Permite usar os recursos do Cloudflare no `next dev`.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();
