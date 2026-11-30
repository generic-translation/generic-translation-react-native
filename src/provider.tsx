import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  DEFAULT_SOURCE_LOCALE,
  determineLocale,
  requiresTranslation,
  standardizeLocale,
} from "@generic-translation/core";
import {
  GenericTranslationContext,
  GenericTranslationProvider as ReactGenericTranslationProvider,
  type Dictionary,
  type GenericTranslationContextValue,
} from "@generic-translation/react";
import { detectDeviceLocales, type GetDeviceLocales } from "./device";
import { applyRTL as applyRTLToDevice, type RTLResult } from "./rtl";
import { detectStorage, type StorageAdapter } from "./storage";
import { loadLocaleMap, type BundledTranslations, type TranslationMap } from "./translations";

export interface GenericTranslationProviderProps {
  children?: ReactNode;
  /** Rendered until the initial locale and its translations are resolved. Default: nothing (keep your splash screen up). */
  fallback?: ReactNode;
  /** The locale your source strings are written in. Default `"en"`. */
  defaultLocale?: string;
  /** The locales you translate into (the default locale is added automatically). */
  locales?: string[];
  /** Start in this locale, skipping stored/device detection (still switchable). */
  locale?: string;
  /**
   * Bundled translation maps, e.g. `{ es: () => require("./locales/es.json") }`. Functions let
   * Metro bundle the JSON with a literal `require` and load it lazily (they may return a Promise).
   */
  translations?: BundledTranslations;
  /** Custom loader for a locale's map. When set it replaces bundled/CDN sources. */
  loadTranslations?: (locale: string) => Promise<TranslationMap> | TranslationMap;
  /** Fetch maps from the Generic Translation CDN (`fetchCdn`), cached on the device with stale-while-revalidate. */
  projectId?: string;
  /** Generic Translation API origin. */
  baseUrl?: string;
  /** Custom `fetch` for the CDN request. */
  fetch?: typeof fetch;
  /** Where the chosen locale and CDN cache live. Default: AsyncStorage when installed, else memory. */
  storage?: StorageAdapter;
  /** Key for the persisted locale. Default `"generic-translation-locale"`. */
  storageKey?: string;
  /** Prefix of the cache keys for CDN maps. Default `"generic-translation-translations:"`. */
  cachePrefix?: string;
  /** Device language preferences. Default: expo-localization, react-native-localize, then `Intl`. */
  getDeviceLocales?: GetDeviceLocales;
  /** Nested dictionary for `useDictionary()`. */
  dictionary?: Dictionary;
  /** Called after the locale changed (including the initial resolution). */
  onLocaleChange?: (locale: string) => void;
  /**
   * Opt in to native RTL: on each locale change `I18nManager.allowRTL(true)` and `forceRTL(…)`
   * are called. React Native applies it after a reload; see `onRTLChange` / `useRTLReloadNeeded()`.
   */
  applyRTL?: boolean;
  /** Called with the result of every `applyRTL`; `needsReload` is true when a reload is required. */
  onRTLChange?: (result: RTLResult) => void;
  /** Loading failures and CDN refresh errors (default: `console.warn`). */
  onError?: (message: string) => void;
  /** DEVELOPMENT ONLY: see `@generic-translation/react`. */
  devApiKey?: string;
  /** Give up waiting for the initial translations after this long and render the source text. Default 5000 ms. */
  initialLoadTimeoutMs?: number;
}

interface NativeState {
  rtlReloadNeeded: boolean;
}
const NativeContext = createContext<NativeState>({ rtlReloadNeeded: false });

/** True after `applyRTL` changed the layout direction and the app must reload for it to apply. */
export function useRTLReloadNeeded(): boolean {
  return useContext(NativeContext).rtlReloadNeeded;
}

function std(locale: string): string {
  try {
    return standardizeLocale(locale);
  } catch {
    return locale;
  }
}

function needsTranslation(defaultLocale: string, locale: string): boolean {
  try {
    return requiresTranslation(defaultLocale, locale);
  } catch {
    return defaultLocale !== locale;
  }
}

async function safe<V>(run: () => V | Promise<V>): Promise<V | undefined> {
  try {
    return await run();
  } catch {
    return undefined;
  }
}

function withTimeout<V>(promise: Promise<V>, ms: number, fallback: V): Promise<V> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

const EMPTY: TranslationMap = Object.freeze({}) as TranslationMap;

/** Native root of Generic Translation. Same hooks and components as `@generic-translation/react`; no DOM, cookies or `document`. */
export function GenericTranslationProvider(props: GenericTranslationProviderProps): ReactNode {
  const defaultLocale = std(props.defaultLocale ?? DEFAULT_SOURCE_LOCALE);
  const localesKey = (props.locales ?? []).join(",");
  const locales = useMemo(() => {
    const out = [defaultLocale];
    for (const locale of (props.locales ?? []).map(std)) if (!out.includes(locale)) out.push(locale);
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultLocale, localesKey]);

  const storage = useMemo(() => props.storage ?? detectStorage(), [props.storage]);
  const storageKey = props.storageKey ?? "generic-translation-locale";

  const latest = useRef({ props, locales, defaultLocale, storage, storageKey });
  latest.current = { props, locales, defaultLocale, storage, storageKey };

  const [state, setState] = useState<{ ready: boolean; locale: string; maps: Record<string, TranslationMap> }>({
    ready: false,
    locale: props.locale ? std(props.locale) : defaultLocale,
    maps: {},
  });
  const stateRef = useRef(state);
  stateRef.current = state;
  const [loading, setLoading] = useState(0);
  const [rtlReloadNeeded, setRtlReloadNeeded] = useState(false);
  const mounted = useRef(true);
  const requestId = useRef(0);

  const report = useCallback((message: string) => {
    const handler = latest.current.props.onError;
    if (handler) handler(message);
    else console.warn(`[generic-translation] ${message}`);
  }, []);

  const load = useCallback(
    (locale: string) => {
      const { props: p, storage: s } = latest.current;
      return loadLocaleMap(locale, {
        loadTranslations: p.loadTranslations,
        translations: p.translations,
        projectId: p.projectId,
        baseUrl: p.baseUrl,
        fetch: p.fetch,
        storage: s,
        cachePrefix: p.cachePrefix ?? "generic-translation-translations:",
        onError: report,
        onRefreshed: (refreshed, map) => {
          if (mounted.current) setState((prev) => ({ ...prev, maps: { ...prev.maps, [refreshed]: map } }));
        },
      });
    },
    [report],
  );

  const afterChange = useCallback((locale: string) => {
    const { props: p } = latest.current;
    if (p.applyRTL) {
      const result = applyRTLToDevice(locale);
      if (mounted.current) setRtlReloadNeeded(result.needsReload);
      p.onRTLChange?.(result);
    }
    p.onLocaleChange?.(locale);
  }, []);

  // Initial resolution: explicit prop, else stored choice, else device languages, else default.
  useEffect(() => {
    mounted.current = true;
    let cancelled = false;
    void (async () => {
      const { props: p, locales: supported, defaultLocale: fallbackLocale, storage: s, storageKey: key } = latest.current;
      let locale: string | undefined = p.locale ? std(p.locale) : undefined;
      if (!locale) {
        const stored = await safe(() => s.getItem(key));
        const device = (await safe(() => (p.getDeviceLocales ?? detectDeviceLocales)())) ?? [];
        const wanted = [stored, ...device].filter((x): x is string => typeof x === "string" && x.length > 0).map(std);
        locale = wanted.length > 0 ? await safe(() => determineLocale(wanted, supported)) : undefined;
      }
      if (locale && !supported.includes(locale)) locale = await safe(() => determineLocale(locale!, supported));
      locale ??= fallbackLocale;
      const map = needsTranslation(fallbackLocale, locale)
        ? await withTimeout(load(locale), p.initialLoadTimeoutMs ?? 5000, EMPTY)
        : EMPTY;
      if (cancelled) return;
      setState((prev) => ({ ready: true, locale: locale!, maps: { ...prev.maps, [locale!]: { ...map, ...prev.maps[locale!] } } }));
      afterChange(locale);
    })();
    return () => {
      cancelled = true;
      mounted.current = false;
    };
  }, [load, afterChange]);

  const setLocale = useCallback(
    async (requested: string): Promise<void> => {
      const { locales: supported, defaultLocale: fallbackLocale, storage: s, storageKey: key } = latest.current;
      const wanted = std(requested);
      const target = supported.includes(wanted) ? wanted : determineLocale(wanted, supported);
      if (!target) return;
      const id = ++requestId.current;
      let map = stateRef.current.maps[target];
      if (!map && needsTranslation(fallbackLocale, target)) {
        setLoading((n) => n + 1);
        try {
          map = await load(target);
        } finally {
          if (mounted.current) setLoading((n) => n - 1);
        }
      }
      if (id !== requestId.current || !mounted.current) return;
      const changed = stateRef.current.locale !== target;
      setState((prev) => ({ ...prev, locale: target, maps: map ? { ...prev.maps, [target]: map } : prev.maps }));
      void safe(() => s.setItem(key, target));
      if (changed) afterChange(target);
    },
    [load, afterChange],
  );

  // Controlled `locale` prop changes after mount.
  const firstProp = useRef(true);
  useEffect(() => {
    if (firstProp.current) {
      firstProp.current = false;
      return;
    }
    if (props.locale) void setLocale(props.locale);
  }, [props.locale, setLocale]);

  const translations = state.maps[state.locale] ?? EMPTY;
  const native = useMemo(() => ({ rtlReloadNeeded }), [rtlReloadNeeded]);

  if (!state.ready) return <>{props.fallback ?? null}</>;

  return (
    <ReactGenericTranslationProvider
      locale={state.locale}
      defaultLocale={defaultLocale}
      locales={locales}
      translations={translations}
      dictionary={props.dictionary}
      devApiKey={props.devApiKey}
      projectId={props.projectId}
      baseUrl={props.baseUrl}
      detectLocale={false}
      updateHtmlAttributes={false}
    >
      <NativeBridge setLocale={setLocale} loading={loading > 0}>
        <NativeContext.Provider value={native}>{props.children}</NativeContext.Provider>
      </NativeBridge>
    </ReactGenericTranslationProvider>
  );
}

/** Replaces the web provider's `setLocale` (cookie/localStorage/URL based) with the native one. */
function NativeBridge(props: { setLocale: (locale: string) => Promise<void>; loading: boolean; children?: ReactNode }): ReactNode {
  const ctx = useContext(GenericTranslationContext);
  const value = useMemo<GenericTranslationContextValue>(
    () => ({ ...ctx, setLocale: props.setLocale, isLoading: props.loading || ctx.isLoading }),
    [ctx, props.setLocale, props.loading],
  );
  return <GenericTranslationContext.Provider value={value}>{props.children}</GenericTranslationContext.Provider>;
}
