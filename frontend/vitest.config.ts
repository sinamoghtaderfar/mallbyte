import path from "node:path";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
    exclude: ["e2e/**", "node_modules/**", ".next/**"],
    // next-intl's middleware imports `next/server` without an extension; bundling it through
    // Vite resolves that import so the real locale proxy can be tested.
    server: { deps: { inline: [/next-intl/] } },
  },
});
