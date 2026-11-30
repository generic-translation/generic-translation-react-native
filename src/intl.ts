export type IntlFeature =
  | "getCanonicalLocales"
  | "Locale"
  | "PluralRules"
  | "NumberFormat"
  | "DateTimeFormat"
  | "RelativeTimeFormat"
  | "ListFormat"
  | "DisplayNames";

export interface IntlSupport {
  /** True when everything Generic Translation uses is present. */
  ok: boolean;
  /** Features that are missing or throw when used. */
  missing: IntlFeature[];
  /** Per-feature result. */
  supported: Record<IntlFeature, boolean>;
  /**
   * With `options.locales`: for each feature that has `supportedLocalesOf`, the requested locales
   * the runtime has no data for (it would silently use another locale).
   */
  unsupportedLocales: Partial<Record<IntlFeature, string[]>>;
  /** True when running on Hermes (`global.HermesInternal`). */
  hermes: boolean;
}

const FEATURES: IntlFeature[] = [
  "getCanonicalLocales",
  "Locale",
  "PluralRules",
  "NumberFormat",
  "DateTimeFormat",
  "RelativeTimeFormat",
  "ListFormat",
  "DisplayNames",
];

function probe(feature: IntlFeature): boolean {
  const intl = (globalThis as { Intl?: Record<string, unknown> }).Intl;
  if (!intl) return false;
  try {
    switch (feature) {
      case "getCanonicalLocales":
        return typeof intl.getCanonicalLocales === "function" && (intl.getCanonicalLocales as (l: string) => string[])("en-us")[0] === "en-US";
      case "Locale": {
        const locale = new (intl.Locale as new (tag: string) => { maximize(): { toString(): string } })("en");
        return typeof locale.maximize === "function" && locale.maximize().toString() === "en-Latn-US";
      }
      case "PluralRules":
        return new (intl.PluralRules as typeof Intl.PluralRules)("en").select(1) === "one";
      case "NumberFormat":
        return new (intl.NumberFormat as typeof Intl.NumberFormat)("en").format(1000) === "1,000";
      case "DateTimeFormat":
        return typeof new (intl.DateTimeFormat as typeof Intl.DateTimeFormat)("en", { dateStyle: "medium" }).format(0) === "string";
      case "RelativeTimeFormat":
        return new (intl.RelativeTimeFormat as typeof Intl.RelativeTimeFormat)("en").format(-1, "day") === "1 day ago";
      case "ListFormat":
        return new (intl.ListFormat as typeof Intl.ListFormat)("en").format(["a", "b"]) === "a and b";
      case "DisplayNames":
        return new (intl.DisplayNames as typeof Intl.DisplayNames)("en", { type: "region" }).of("US") === "United States";
    }
  } catch {
    return false;
  }
}

/**
 * Check which `Intl` pieces Generic Translation needs are missing at runtime (Hermes ships only part of
 * ECMA-402; see the README). Cheap enough to call once at startup and log in development.
 *
 * ```ts
 * const intl = checkIntlSupport({ locales: ["es", "ar"] });
 * if (!intl.ok) console.warn("Missing Intl:", intl.missing);
 * ```
 */
export function checkIntlSupport(options: { locales?: string[] } = {}): IntlSupport {
  const supported = {} as Record<IntlFeature, boolean>;
  for (const feature of FEATURES) supported[feature] = probe(feature);
  const missing = FEATURES.filter((feature) => !supported[feature]);

  const unsupportedLocales: IntlSupport["unsupportedLocales"] = {};
  const intl = (globalThis as { Intl?: Record<string, { supportedLocalesOf?: (l: string[]) => string[] }> }).Intl;
  if (options.locales?.length && intl) {
    for (const feature of ["PluralRules", "NumberFormat", "DateTimeFormat", "RelativeTimeFormat", "ListFormat", "DisplayNames"] as const) {
      if (!supported[feature]) continue;
      try {
        const have = intl[feature]?.supportedLocalesOf?.(options.locales) ?? [];
        const haveLower = new Set(have.map((l) => l.toLowerCase()));
        const lacking = options.locales.filter((l) => !haveLower.has(l.toLowerCase()));
        if (lacking.length > 0) unsupportedLocales[feature] = lacking;
      } catch {
        // ignore
      }
    }
  }
  const hermes = typeof (globalThis as { HermesInternal?: unknown }).HermesInternal === "object";
  return { ok: missing.length === 0, missing, supported, unsupportedLocales, hermes };
}
