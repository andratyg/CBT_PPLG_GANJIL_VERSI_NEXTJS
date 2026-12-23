import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const akar = fileURLToPath(new URL(".", import.meta.url)).replace(/[\\/]$/, "");
const alias = {
  "@": akar,
  // Paket ini sengaja melempar error di luar server Next.js.
  "server-only": `${akar}/tests/kosong.ts`,
};

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias },
        test: { name: "unit", include: ["tests/unit/**/*.test.{ts,tsx}"] },
      },
      {
        resolve: { alias },
        test: {
          name: "emulator",
          include: ["tests/emulator/**/*.test.{ts,tsx}"],
          fileParallelism: false,
          testTimeout: 20_000,
          hookTimeout: 40_000,
        },
      },
    ],
  },
});
