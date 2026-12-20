import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const pkg = (name: string) => fileURLToPath(new URL(`./packages/${name}/src`, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@videoscript\/(lang|engine|media|editor|mcp)\/(.*)$/, replacement: fileURLToPath(new URL("./packages", import.meta.url)) + "/$1/src/$2" },
      { find: "@videoscript/lang", replacement: pkg("lang") },
      { find: "@videoscript/engine", replacement: pkg("engine") },
      { find: "@videoscript/media", replacement: pkg("media") },
      { find: "@videoscript/editor", replacement: pkg("editor") },
      { find: "@videoscript/mcp", replacement: pkg("mcp") },
    ],
  },
  test: {
    include: ["packages/**/src/**/*.test.ts", "tests/*.test.ts", "tests/e2e/**/*.test.ts"],
    testTimeout: 30000,
  },
});
