import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => ({
  plugins: [tsconfigPaths(), react()],
  test: {
    coverage: {
      provider: "v8",
      include: ["lib/otorisasi.ts", "lib/layanan/item.ts", "schema/skema.ts", "app/dasbor/actions.ts"],
      exclude: ["lib/prisma.ts", "lib/auth.ts", "lib/generated/**"],
      reporter: ["text", "html"],
      thresholds: { lines: 70, branches: 60 },
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: [
            "{lib,schema,app,components}/**/*.test.{ts,tsx}",
            "tests/api/item-idor.test.ts",
            "tests/eksternal/**/*.test.ts",
          ],
          env: {
            ENCRYPTION_KEY: "kunci-test-32-karakter-sintetis!",
            HMAC_SECRET: "hmac-secret-sintetis-untuk-testing",
          },
        },
      },
      {
        extends: true,
        test: {
          name: "integrasi",
          include: [
            "tests/integrasi/**/*.test.ts",
            "tests/api/item.test.ts",
            "tests/api/item-id.test.ts",
            "tests/api/aksesitem.test.ts",
            "tests/api/cuaca.test.ts",
            "tests/aksi/**/*.test.ts",
          ],
          env: {
            ...loadEnv(mode, process.cwd(), ""),
            ENCRYPTION_KEY: "kunci-test-32-karakter-sintetis!",
            HMAC_SECRET: "hmac-secret-sintetis-untuk-testing",
          },
          setupFiles: ["./tests/setup-integrasi.ts"],
          fileParallelism: false,
        },
      },
    ],
  },
}));
