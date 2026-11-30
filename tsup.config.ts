import { defineConfig } from "tsup";

export default defineConfig({
  entry: { index: "src/index.ts", polyfills: "src/polyfills.ts" },
  format: ["esm", "cjs"],
  dts: true,
  sourcemap: true,
  clean: true,
  splitting: false,
  target: "es2020",
  // Optional native/JS modules are loaded with literal `require("…")` calls inside try/catch so
  // Metro can see them; keep every dependency external.
  external: [
    "react",
    "react-native",
    "@generic-translation/core",
    /^@generic-translation\/react(\/.*)?$/,
    "@react-native-async-storage/async-storage",
    "expo-localization",
    "react-native-localize",
    /^@formatjs\//,
  ],
});
