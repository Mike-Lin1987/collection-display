import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-pool-workers";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  plugins: [
    cloudflareTest(async () => ({
      miniflare: {
        compatibilityDate: "2026-08-08",
        compatibilityFlags: ["nodejs_compat"],
        d1Databases: ["DB"],
        r2Buckets: ["IMAGES"],
        bindings: {
          TEST_MIGRATIONS: await readD1Migrations(path.join(root, "drizzle")),
          AI_MANAGEMENT_PASSWORD: "test-management-password",
          AI_SESSION_SECRET: "test-session-secret-with-at-least-32-characters",
          OPENAI_API_KEY: "test-openai-key",
        },
      },
    })),
  ],
  resolve: {
    alias: {
      "@": path.join(root, "src"),
      "server-only": path.join(root, "test/server-only.ts"),
    },
  },
  test: {
    include: ["src/**/*.worker.test.ts"],
    setupFiles: ["./test/apply-migrations.ts"],
  },
});
