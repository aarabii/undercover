import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { cloudflareTest } from "@cloudflare/vitest-plugin";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    cloudflareTest({
      // The same Worker, wrapped so tests can count the rows it writes.
      main: path.resolve(__dirname, "../../tests/server/support/worker.ts"),
      wrangler: {
        configPath: path.resolve(__dirname, "wrangler.jsonc"),
      },
      // Set here, so the tests don't depend on a .dev.vars file.
      miniflare: { bindings: { ALLOWED_ORIGINS: "http://localhost:4321" } },
    }),
  ],
  test: {
    include: ["../../tests/server/**/*.test.ts"],
  },
});
