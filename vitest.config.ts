import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["eval/**/*.test.ts"],
    // The tests share one index and the SKA_API_KEY env var, so they must not
    // run concurrently.
    fileParallelism: false,
    sequence: { concurrent: false },
    testTimeout: 60_000,
  },
});
