// Everything from @generic-translation/react under the same names (the CLI treats this package like
// @generic-translation/react), except GenericTranslationProvider and LocaleSelector, which are the native versions.
export {
  T,
  Var,
  Num,
  Currency,
  DateTime,
  RelativeTime,
  Plural,
  Branch,
  useGenericTranslation,
  useDictionary,
  useLocale,
  useSetLocale,
  useLocales,
  useLocaleProperties,
  useLocaleDirection,
  useGenericTranslationContext,
  GenericTranslationContext,
  serializeChildren,
  localizePath,
} from "@generic-translation/react";
export type {
  TProps,
  GenericTranslationContextValue,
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
} from "@generic-translation/react";

export { GenericTranslationProvider, useRTLReloadNeeded } from "./provider";
export type { GenericTranslationProviderProps } from "./provider";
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
