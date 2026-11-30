import { checkIntlSupport, type IntlFeature } from "./intl";

declare const require: ((id: string) => unknown) | undefined;

/**
 * Optional `@formatjs` polyfills. None is a dependency of this package: each is loaded only if
 * you installed it AND the runtime lacks the feature. The `require` strings are literal so
 * Metro can resolve them (they are inside try/catch: missing packages are skipped).
 * Order matters (canonical locales -> Locale -> the rest).
 */
export const polyfillLoaders: Record<IntlFeature, { pkg: string; load: () => unknown }> = {
  getCanonicalLocales: {
    pkg: "@formatjs/intl-getcanonicallocales",
    load: () => {
      try {
        require!("@formatjs/intl-getcanonicallocales/polyfill");
      } catch {
        throw new Error("not installed");
      }
    },
  },
  Locale: {
    pkg: "@formatjs/intl-locale",
    load: () => {
      try {
        require!("@formatjs/intl-locale/polyfill");
      } catch {
        throw new Error("not installed");
      }
    },
  },
  PluralRules: {
    pkg: "@formatjs/intl-pluralrules",
    load: () => {
      try {
        require!("@formatjs/intl-pluralrules/polyfill");
      } catch {
        throw new Error("not installed");
      }
    },
  },
  NumberFormat: {
    pkg: "@formatjs/intl-numberformat",
    load: () => {
      try {
        require!("@formatjs/intl-numberformat/polyfill");
      } catch {
        throw new Error("not installed");
      }
    },
  },
  DateTimeFormat: {
    pkg: "@formatjs/intl-datetimeformat",
    load: () => {
      try {
        require!("@formatjs/intl-datetimeformat/polyfill");
      } catch {
        throw new Error("not installed");
      }
    },
  },
  RelativeTimeFormat: {
    pkg: "@formatjs/intl-relativetimeformat",
    load: () => {
      try {
        require!("@formatjs/intl-relativetimeformat/polyfill");
      } catch {
        throw new Error("not installed");
      }
    },
  },
  ListFormat: {
    pkg: "@formatjs/intl-listformat",
    load: () => {
      try {
        require!("@formatjs/intl-listformat/polyfill");
      } catch {
        throw new Error("not installed");
      }
    },
  },
  DisplayNames: {
    pkg: "@formatjs/intl-displaynames",
    load: () => {
      try {
        require!("@formatjs/intl-displaynames/polyfill");
      } catch {
        throw new Error("not installed");
      }
    },
  },
};

export interface PolyfillReport {
  /** Polyfills that were loaded because the feature was missing. */
  loaded: IntlFeature[];
  /** Features still missing because the polyfill package is not installed (install these). */
  notInstalled: { feature: IntlFeature; pkg: string }[];
  /** Features the runtime already supports. */
  alreadySupported: IntlFeature[];
}

/**
 * Load the `@formatjs/intl-*` polyfills the runtime needs and you have installed.
 * Locale data is separate: import e.g. `@formatjs/intl-pluralrules/locale-data/fr` yourself
 * (static imports, one per language you ship).
 */
export function installIntlPolyfills(
  loaders: Record<IntlFeature, { pkg: string; load: () => unknown }> = polyfillLoaders,
  check: () => { supported: Record<IntlFeature, boolean> } = () => checkIntlSupport(),
): PolyfillReport {
  const report: PolyfillReport = { loaded: [], notInstalled: [], alreadySupported: [] };
  const order = Object.keys(loaders) as IntlFeature[];
  for (const feature of order) {
    if (check().supported[feature]) {
      report.alreadySupported.push(feature);
      continue;
    }
    try {
      loaders[feature].load();
      report.loaded.push(feature);
    } catch {
      report.notInstalled.push({ feature, pkg: loaders[feature].pkg });
    }
  }
  return report;
}

// Importing "@generic-translation/react-native/polyfills" first thing in your entry file installs them.
installIntlPolyfills();
