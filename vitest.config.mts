import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // "server-only" só existe no bundle do Next.
      "server-only": path.resolve(import.meta.dirname, "src/test/vazio.ts"),
    },
  },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
