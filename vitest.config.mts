import { defineConfig } from "vitest/config";
import path from "node:path";

const here = import.meta.dirname;

export default defineConfig({
  resolve: { alias: { "@": path.resolve(here, "src"), "server-only": path.resolve(here, "tests/unit/empty.ts") } },
  test: { include: ["tests/unit/**/*.test.ts"], environment: "node" },
});
