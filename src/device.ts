import { defaultModules, tryLoad, type OptionalModules } from "./storage";

/** Returns BCP 47 tags, most preferred first. May be async. */
export type GetDeviceLocales = () => string[] | Promise<string[]>;

interface LocaleLike {
  languageTag?: string;
}

function tags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item : (item as LocaleLike | undefined)?.languageTag))
    .filter((tag): tag is string => typeof tag === "string" && tag.length > 0);
}

/** The runtime's own locale (Hermes `Intl`), as a one-element list (or empty). */
export function intlLocales(): string[] {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale;
    return locale ? [locale] : [];
  } catch {
    return [];
  }
}

/**
 * Device language preferences: `expo-localization` or `react-native-localize` when installed,
 * otherwise `Intl.DateTimeFormat().resolvedOptions().locale`.
 */
export function detectDeviceLocales(modules: OptionalModules = defaultModules): string[] {
  for (const loader of [modules.expoLocalization, modules.rnLocalize]) {
    const mod = tryLoad(loader) as { getLocales?: () => unknown; locales?: unknown } | undefined;
    if (!mod) continue;
    let found: string[] = [];
    try {
      found = tags(typeof mod.getLocales === "function" ? mod.getLocales() : mod.locales);
    } catch {
      found = [];
    }
    if (found.length > 0) return found;
  }
  return intlLocales();
}
