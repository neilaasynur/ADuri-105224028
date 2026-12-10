import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => ({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    env: {
      ...loadEnv(mode, process.cwd(), ""),
      // Kunci sintetis untuk keperluan uji — BUKAN kunci produksi
      ENCRYPTION_KEY: "kunci-test-32-karakter-sintetis!",
      HMAC_SECRET: "hmac-secret-sintetis-untuk-testing",
    },
    fileParallelism: false,
    unstubGlobals: true,
  },
}));
