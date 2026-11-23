// Everything from @loqua/react under the same names (the CLI treats this package like
// @loqua/react), except LoquaProvider and LocaleSelector, which are the native versions.
export {
  T,
  Var,
  Num,
  Currency,
  DateTime,
  RelativeTime,
  Plural,
  Branch,
  useLoqua,
  useDictionary,
  useLocale,
  useSetLocale,
  useLocales,
  useLocaleProperties,
  useLocaleDirection,
  useLoquaContext,
  LoquaContext,
  serializeChildren,
  localizePath,
} from "@loqua/react";
export type {
  TProps,
  LoquaContextValue,
  VarProps,
  NumProps,
  CurrencyProps,
  DateTimeProps,
  RelativeTimeProps,
  PluralProps,
  BranchProps,
  Dictionary,
  DictionaryLeaf,
  DictionaryFunction,
  TranslateFunction,
  MessageValues,
  LocaleProperties,
} from "@loqua/react";

export { LoquaProvider, useRTLReloadNeeded } from "./provider";
export type { LoquaProviderProps } from "./provider";
export { LocaleSelector } from "./components";
export type { LocaleSelectorProps } from "./components";

export { applyRTL } from "./rtl";
export type { RTLResult, I18nManagerLike } from "./rtl";
export { createMemoryStorage, detectStorage } from "./storage";
export type { StorageAdapter, OptionalModules } from "./storage";
export { detectDeviceLocales, intlLocales } from "./device";
export type { GetDeviceLocales } from "./device";
export { loadLocaleMap, cacheKey } from "./translations";
export type { TranslationMap, TranslationSource, BundledTranslations, LoadOptions } from "./translations";
export { checkIntlSupport } from "./intl";
export type { IntlSupport, IntlFeature } from "./intl";
