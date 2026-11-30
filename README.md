# @generic-translation/react-native

> **Not on npm yet.** The `@generic-translation/*` packages are not published to the npm registry, so `pnpm add @generic-translation/react-native` will not work as written until they are. For now, clone [generic-translation/generic-translation](https://github.com/generic-translation/generic-translation) with `--recurse-submodules`, run `pnpm run bootstrap`, and link the packages (`pnpm add link:/path/to/generic-translation/packages/react-native`, with `link:` overrides for `@generic-translation/core` and `@generic-translation/react`; `examples/expo-app` shows the setup, including the Metro config for linked packages).

> **Not run on a device.** This package was developed without a simulator or phone. Its behavior is verified with unit tests against a mocked `react-native`, and the example app was compiled by Metro/Hermes (`expo export`) and type-checked, but nothing here has been launched on iOS or Android. See [What was verified](#what-was-verified).

[Generic Translation](https://generic-translation.pages.dev) for React Native and Expo. Same `<T>` / `useGenericTranslation()` API as `@generic-translation/react`, with a provider made for native: no DOM, cookies or `document`; the locale is saved in AsyncStorage; the device language picks the first locale; translations are bundled JSON or come from the Generic Translation CDN with an offline cache.

```bash
pnpm add @generic-translation/react-native @generic-translation/react @generic-translation/core
# optional, auto-detected when installed:
pnpm add @react-native-async-storage/async-storage expo-localization   # or react-native-localize
```

Peer dependencies: `react >= 18`, `react-native >= 0.73`. Optional peers: `@react-native-async-storage/async-storage`, `expo-localization`, `react-native-localize`.

This package re-exports the whole `@generic-translation/react` surface under the same names (`T`, `Var`, `Num`, `Currency`, `DateTime`, `RelativeTime`, `Plural`, `Branch`, `useGenericTranslation`, `useDictionary`, `useLocale`, `useSetLocale`, `useLocales`, `useLocaleProperties`, `useLocaleDirection`, `useGenericTranslationContext`, `serializeChildren`, `localizePath`) except `GenericTranslationProvider` and `LocaleSelector`, which are native implementations. `T` is the unmodified `@generic-translation/react` component (same reference), so the CLI treats imports from `@generic-translation/react-native` exactly like imports from `@generic-translation/react` and extracts the same messages and hashes.

## Quick start

```tsx
import { GenericTranslationProvider, LocaleSelector, T, Var, Plural, Num } from "@generic-translation/react-native";
import { Text } from "react-native";

// Literal require() calls so Metro bundles the JSON; the functions load each map lazily.
const translations = {
  es: () => require("./locales/es.json"),
  fr: () => require("./locales/fr.json"),
};

export default function App() {
  return (
    <GenericTranslationProvider defaultLocale="en" locales={["es", "fr"]} translations={translations}>
      <Text>
        <T>
          Hello <Text style={{ fontWeight: "700" }}><Var name="user">Ada</Var></Text>, you have{" "}
          <Plural n={3} one="one message"><Num>{3}</Num> messages</Plural>.
        </T>
      </Text>
      <LocaleSelector />
    </GenericTranslationProvider>
  );
}
```

Run `generic-translation translate` (the Generic Translation CLI) with `"output": "locales/[locale].json"` in `generic-translation.config.json` to produce the JSON files, or set `projectId` to use the CDN.

## `<GenericTranslationProvider>`

| Prop | Description |
|------|-------------|
| `defaultLocale` | Language of your source strings (default `"en"`). |
| `locales` | Target locales (the default is added automatically). |
| `locale` | Start in this locale; skips stored/device detection. Later changes of the prop switch locale. |
| `translations` | Bundled maps `{ [locale]: map \| () => map \| Promise<map> }`. A module namespace `{ default: map }` (from `import()`) is unwrapped. |
| `loadTranslations` | `(locale) => map \| Promise<map>`; replaces the bundled and CDN sources. |
| `projectId`, `baseUrl`, `fetch` | Load maps from the Generic Translation CDN with `fetchCdn`. |
| `storage` | `{ getItem, setItem, removeItem? }`, sync or async (AsyncStorage-compatible). Default: AsyncStorage when installed, otherwise in memory (the choice then lasts for the app session only). |
| `storageKey`, `cachePrefix` | Keys used in `storage` (`"generic-translation-locale"`, `"generic-translation-translations:"`). |
| `getDeviceLocales` | `() => string[] \| Promise<string[]>`. Default: `expo-localization` `getLocales()`, else `react-native-localize` `getLocales()`, else `Intl.DateTimeFormat().resolvedOptions().locale`. |
| `fallback` | Rendered until the initial locale and translations are resolved. Default: nothing (keep your splash screen up). |
| `dictionary` | Nested dictionary for `useDictionary()`. |
| `onLocaleChange` | Called after the locale is applied, including the initial resolution. |
| `applyRTL`, `onRTLChange` | See [RTL](#rtl). |
| `onError` | Receives load/refresh failures (default `console.warn`). Nothing in the provider throws. |
| `initialLoadTimeoutMs` | Stop waiting for the first translations after this long and render source text (default 5000). |
| `devApiKey` | Development only, as in `@generic-translation/react`. |

Locale resolution at startup: `locale` prop, else the stored choice, else the device languages (best match via `determineLocale`, so `es-MX` finds `es`), else `defaultLocale`. A locale is stored only when the user switches (`setLocale`), so followers of the system language keep following it.

`setLocale(locale)` negotiates the locale, loads its map **before** switching (the old language stays visible until the new one is ready; `isLoading` is true meanwhile), persists the choice and calls `onLocaleChange`. Unknown locales are ignored. Changing the system language while the app runs is not observed; the new device language is picked up at the next launch.

### Translation sources

1. `loadTranslations`, if given (used as is).
2. Otherwise bundled `translations[locale]` is the base.
3. With `projectId`, the map saved on the device from the last CDN fetch is layered over the bundle and a CDN request starts in the background (stale-while-revalidate): the UI renders at once from bundle/cache, and when the fresh map arrives the provider re-renders and saves it for the next launch. When there is neither bundle nor cache, the first launch waits for the network (bounded by `initialLoadTimeoutMs`); offline it shows source text. A failed refresh keeps what you have.

## `<T>` with `<Text>`

`<T>` does not touch any DOM API: it serializes its children into an ICU message, looks the hash up, and renders strings and cloned elements back. Put it **inside** a `<Text>` (as in the example) or around `<Text>` elements that are themselves inside a parent `<Text>`. Nested `<Text>` elements become numbered tags (`Hello <0>world</0>, <1>friend</1>!`), and a translator may reorder them; each keeps its own `style`/`onPress`. `T` renders a string or a fragment, which is valid inside `<Text>`; React Native forbids bare strings outside `<Text>`, so wrap accordingly. `useGenericTranslation()` returns plain strings for props like `placeholder` and `accessibilityLabel`.

## `<LocaleSelector>`

Built from `View`, `Text`, `Pressable`, `ScrollView` and `Modal` only. Each language is shown in its own name.

- `variant="inline"` (default): a wrapping row of `radio` buttons inside a `radiogroup`; `accessibilityState.selected` marks the current one and `accessibilityLanguage` is set per option.
- `variant="modal"`: a button (`accessibilityLabel` "Language: English") opening a sheet with the same radios and a close button (`closeLabel`).

Props: `locales`, `names`, `showEmoji`, `accessibilityLabel`, `closeLabel`, `onChange`, `style`, `itemStyle`, `selectedItemStyle`, `textStyle`, `selectedTextStyle`, `testID`. Touch targets are at least 44 x 44.

## RTL

`useLocaleDirection()` returns `"ltr" | "rtl"` for the current locale. Native layout direction is global and React Native applies a change only after a reload, so it is opt-in:

```tsx
<GenericTranslationProvider applyRTL onRTLChange={({ needsReload }) => needsReload && askUserToRestart()} …>
```

On every locale change (and at startup) `I18nManager.allowRTL(true)` is called and `I18nManager.forceRTL(isRtlLocale)` when the current direction differs. `useRTLReloadNeeded()` becomes true while a restart is pending; reload with `expo-updates` (`Updates.reloadAsync()`), `react-native-restart`, or ask the user. The standalone `applyRTL(locale)` function does the same imperatively and returns `{ direction, isRTL, needsReload }`.

## Intl on Hermes

`@generic-translation/core` formats with `Intl`: `PluralRules` (ICU plurals), `NumberFormat`, `DateTimeFormat`, `RelativeTimeFormat`, `ListFormat`, `DisplayNames` and `Locale` (locale negotiation, names, direction). React Native apps run on Hermes, whose ECMA-402 coverage is partial: per Hermes's own [`IntlAPIs.md`](https://github.com/facebook/hermes/blob/main/doc/IntlAPIs.md), `Collator`, `DateTimeFormat`, `NumberFormat` and `getCanonicalLocales` are implemented (with platform-specific gaps, e.g. iOS `NumberFormat` lacks compact notation), and the other APIs are not listed there. The [FormatJS Hermes guide](https://formatjs.github.io/docs/guides/react-native-hermes) reports `PluralRules` as available in recent builds (older ones need a polyfill) and `RelativeTimeFormat`, `ListFormat` and `DisplayNames` as missing. I could not confirm an exact Hermes/React Native version for each API, and it differs between Android and iOS, so do not rely on a table: **run `checkIntlSupport()` on your target devices.**

```ts
import { checkIntlSupport } from "@generic-translation/react-native";

const intl = checkIntlSupport({ locales: ["es", "ar"] });
// { ok, missing: ["Locale", "ListFormat", …], supported: {…}, unsupportedLocales: { PluralRules: ["ar"] }, hermes: true }
if (!intl.ok) console.warn("Missing Intl features:", intl.missing);
```

It probes each API with a real call (not just `typeof`), and with `locales` reports locales a feature has no data for (the runtime would silently substitute another).

### Polyfills

`@generic-translation/react-native/polyfills` is a side-effect import that, for each missing feature, loads the matching `@formatjs/intl-*` polyfill **only if you installed it** (no hard dependency; absent packages are skipped):

```ts
// index.js, before anything else
import "@generic-translation/react-native/polyfills";
```

```bash
pnpm add @formatjs/intl-getcanonicallocales @formatjs/intl-locale @formatjs/intl-pluralrules \
  @formatjs/intl-numberformat @formatjs/intl-datetimeformat @formatjs/intl-relativetimeformat \
  @formatjs/intl-listformat @formatjs/intl-displaynames
```

FormatJS polyfills also need locale data per language, as static imports you add yourself (Metro cannot resolve dynamic ones):

```ts
import "@formatjs/intl-pluralrules/locale-data/es";
import "@formatjs/intl-numberformat/locale-data/es";
import "@formatjs/intl-relativetimeformat/locale-data/es";
// …one per feature per language you ship
```

`installIntlPolyfills()` (also exported from `/polyfills`) returns `{ loaded, notInstalled, alreadySupported }` so you can log what is still missing.

## Metro and optional dependencies

AsyncStorage, `expo-localization` and `react-native-localize` are loaded with literal `require()` calls inside `try` blocks. Metro handles that with `resolver.allowOptionalDependencies = true` (the default in the Expo and React Native CLI configs). The package's `exports` map the `react-native` condition to the CommonJS build so those literal `require` calls survive bundling. If you use a custom resolver that ignores export conditions, pass `storage` and `getDeviceLocales` explicitly and nothing is auto-detected.

## Other exports

`createMemoryStorage()`, `detectStorage()`, `detectDeviceLocales()`, `intlLocales()`, `loadLocaleMap()` (the loader behind the provider: bundle + device cache + CDN), `cacheKey()`, `applyRTL()`, `useRTLReloadNeeded()`, and the types `GenericTranslationProviderProps`, `LocaleSelectorProps`, `StorageAdapter`, `GetDeviceLocales`, `BundledTranslations`, `TranslationMap`, `RTLResult`, `IntlSupport`.

## What was verified

- **38 unit tests** (vitest + `react-test-renderer`, `react-native` mocked): provider startup (fallback, stored vs device vs default, async/throwing providers), bundled map shapes, `setLocale` (load before switch, persistence across a remount, notifications, unknown locales), no DOM globals, `<T>` with nested `<Text>` including reordered tags, `Var`/`Num`/`Plural` inside `Text` and incompatible translations, CDN cache + stale-while-revalidate + failure handling with a fake `fetch`, storage/device detection with fake modules, RTL (`I18nManager` calls and `needsReload`), `checkIntlSupport` against stubbed `Intl`, polyfill loading, and `LocaleSelector` roles/state/modal.
- `examples/expo-app` type-checks and **bundles with Metro for Android (`expo export`, 587 modules, Hermes bytecode)**, which proves the optional-dependency `require`s and the linked-package setup resolve.
- **Not verified:** running on an iOS/Android simulator or device, real AsyncStorage / `expo-localization` / `react-native-localize` behavior (only fakes in tests), real `I18nManager` reload behavior, VoiceOver/TalkBack, which Intl APIs a given Hermes build provides, the iOS bundle, React Native versions other than 0.79 and the New Architecture.

## Development

```bash
pnpm install && pnpm build && pnpm test
pnpm typecheck
pnpm example:typecheck        # installs and type-checks examples/expo-app
```

`pnpm-workspace.yaml` links `@generic-translation/core` and `@generic-translation/react` from `../core` and `../react` (build those first). Tests alias `react-native` to `test/mocks/react-native.tsx` and `react` to this package's copy so the linked `@generic-translation/react` shares one React instance.

## License

MIT © Generic Translation contributors
