import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // The database tests share one database and each starts by emptying it.
    fileParallelism: false,
  },
});
