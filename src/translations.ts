import { GenericTranslation } from "@generic-translation/core";
import type { StorageAdapter } from "./storage";

export type TranslationMap = Record<string, string>;
/** A bundled map, or a function returning one (sync or async) so Metro can `require()` lazily. */
export type TranslationSource = TranslationMap | (() => TranslationMap | Promise<TranslationMap | { default: TranslationMap }>);
export type BundledTranslations = Record<string, TranslationSource>;

export interface LoadOptions {
  loadTranslations?: (locale: string) => Promise<TranslationMap> | TranslationMap;
  translations?: BundledTranslations;
  projectId?: string;
  baseUrl?: string;
  fetch?: typeof fetch;
  storage: StorageAdapter;
  cachePrefix: string;
  /** Called when a background CDN refresh produced a newer map. */
  onRefreshed?: (locale: string, map: TranslationMap) => void;
  onError?: (message: string) => void;
}

function isMap(value: unknown): value is TranslationMap {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

async function bundled(locale: string, options: LoadOptions): Promise<TranslationMap | undefined> {
  const source = options.translations?.[locale];
  if (source === undefined) return undefined;
  try {
    let value: unknown = typeof source === "function" ? await source() : source;
    // `import("./fr.json")` resolves to a module namespace whose map is under `default`.
    if (isMap(value) && isMap(value.default) && Object.keys(value).every((k) => k === "default" || k === "__esModule")) {
      value = value.default;
    }
    return isMap(value) ? value : undefined;
  } catch (error) {
    options.onError?.(`bundled translations for "${locale}" failed: ${(error as Error).message}`);
    return undefined;
  }
}

export function cacheKey(options: Pick<LoadOptions, "cachePrefix" | "projectId">, locale: string): string {
  return `${options.cachePrefix}${options.projectId ?? ""}:${locale}`;
}

async function readCache(locale: string, options: LoadOptions): Promise<TranslationMap | undefined> {
  try {
    const raw = await options.storage.getItem(cacheKey(options, locale));
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { map?: unknown };
    return isMap(parsed.map) ? (parsed.map as TranslationMap) : undefined;
  } catch {
    return undefined;
  }
}

async function writeCache(locale: string, map: TranslationMap, options: LoadOptions): Promise<void> {
  try {
    await options.storage.setItem(cacheKey(options, locale), JSON.stringify({ at: Date.now(), map }));
  } catch {
    // cache is best effort
  }
}

/**
 * Translation map for `locale`.
 *
 * - `loadTranslations` (custom) wins and is used as is.
 * - Otherwise bundled maps are the base. With a `projectId`, the map saved on the device from the
 *   last CDN fetch is layered on top and a CDN request runs in the background
 *   (stale-while-revalidate): `onRefreshed` receives the fresh map and it is saved for next launch.
 *   When there is neither bundle nor cache, the first CDN response is awaited.
 * Never rejects; failures yield `{}`.
 */
export async function loadLocaleMap(locale: string, options: LoadOptions): Promise<TranslationMap> {
  if (options.loadTranslations) {
    try {
      const map = await options.loadTranslations(locale);
      return isMap(map) ? map : {};
    } catch (error) {
      options.onError?.(`loadTranslations("${locale}") failed: ${(error as Error).message}`);
      return {};
    }
  }
  const base = await bundled(locale, options);
  if (!options.projectId) return base ?? {};

  const cached = await readCache(locale, options);
  const revalidate = (async () => {
    const client = new GenericTranslation({ projectId: options.projectId, baseUrl: options.baseUrl, fetch: options.fetch });
    const fresh = await client.fetchCdn(locale);
    if (!isMap(fresh)) throw new Error("CDN returned an unexpected payload");
    await writeCache(locale, fresh, options);
    const merged = { ...base, ...fresh };
    options.onRefreshed?.(locale, merged);
    return merged;
  })();

  if (cached || base) {
    revalidate.catch((error: unknown) => options.onError?.(`CDN refresh for "${locale}" failed: ${(error as Error).message}`));
    return { ...base, ...cached };
  }
  try {
    return await revalidate;
  } catch (error) {
    options.onError?.(`could not fetch "${locale}" from the CDN: ${(error as Error).message}`);
    return {};
  }
}
