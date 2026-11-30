# Deviations

- **No exact Hermes version table.** SPEC asks to document which Hermes versions ship which `Intl` APIs. I could not verify per-version facts (Hermes' `IntlAPIs.md` lists only Collator, DateTimeFormat, NumberFormat and getCanonicalLocales; FormatJS' guide has the rest without versions), so the README documents that and ships `checkIntlSupport()` for authoritative, runtime answers.
- **Provider wraps the web provider.** `GenericTranslationProvider` renders `@generic-translation/react`'s provider (for dictionary and dev-key handling) with `detectLocale={false}` and replaces `setLocale` through the shared `GenericTranslationContext`. The web provider's `document`/`localStorage` access is guarded, and the native wrapper never triggers it.
- **`GenericTranslationProvider` renders `fallback` (default nothing) until the initial locale is resolved**, to avoid a flash of source text; `initialLoadTimeoutMs` bounds the wait.
- **CommonJS is used by Metro** (`react-native` export condition) so literal optional `require`s survive; the ESM build uses `__require` shims and is for Node/test tooling.
- Tests use `react-test-renderer` against a mocked `react-native` rather than `@testing-library/react-native`, which needs the full native jest preset (not vitest-compatible).
