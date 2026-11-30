import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const src = (p: string) => fileURLToPath(new URL(`./src/${p}`, import.meta.url));
const test = (p: string) => fileURLToPath(new URL(`./test/${p}`, import.meta.url));
const dep = (p: string) => fileURLToPath(new URL(`./node_modules/${p}`, import.meta.url));

export default defineConfig({
  esbuild: { jsx: "automatic" },
  resolve: {
    // The linked @generic-translation/react has its own node_modules; force one shared React instance.
    dedupe: ["react"],
    alias: [
      { find: /^react$/, replacement: dep("react/index.js") },
      { find: /^react\/jsx-runtime$/, replacement: dep("react/jsx-runtime.js") },
      { find: /^react\/jsx-dev-runtime$/, replacement: dep("react/jsx-dev-runtime.js") },
      { find: /^react-native$/, replacement: test("mocks/react-native.tsx") },
      { find: /^@generic-translation\/react-native\/polyfills$/, replacement: src("polyfills.ts") },
      { find: /^@generic-translation\/react-native$/, replacement: src("index.ts") },
    ],
  },
  test: {
    environment: "node",
    include: ["test/**/*.test.{ts,tsx}"],
    restoreMocks: true,
    setupFiles: ["test/setup.ts"],
    server: { deps: { inline: [/@generic-translation\//] } },
  },
});
