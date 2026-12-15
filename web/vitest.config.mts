import { defineConfig } from "vitest/config";

/** The tests are of what the server keeps and decides about payments and installers (src/lib). They open no page and call nobody. */
export default defineConfig({
  test: { include: ["tests/**/*.test.ts"] },
});
