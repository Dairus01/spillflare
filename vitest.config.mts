import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    // Simulating a browser costs several seconds per file; DOM tests opt in with
    // a "@vitest-environment jsdom" comment.
    environment: "node",
    setupFiles: ["./vitest.setup.ts"],
    pool: "threads",
    maxWorkers: 1,
    fileParallelism: false,
  },
  resolve: { alias: {
    "@": path.resolve(import.meta.dirname, "./src"),
    "server-only": path.resolve(import.meta.dirname, "./test/server-only.ts"),
  } },
});
