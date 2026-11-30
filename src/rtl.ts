import { I18nManager } from "react-native";
import { getLocaleDirection } from "@generic-translation/core";

/** The slice of React Native's `I18nManager` that `applyRTL` touches. */
export interface I18nManagerLike {
  isRTL: boolean;
  allowRTL(allow: boolean): void;
  forceRTL(force: boolean): void;
}

export interface RTLResult {
  direction: "ltr" | "rtl";
  /** What the native layout direction is right now. */
  isRTL: boolean;
  /** True when the layout direction must change but only takes effect after the app reloads. */
  needsReload: boolean;
}

/**
 * Make the native layout direction follow `locale`: calls `I18nManager.allowRTL(true)` and
 * `forceRTL(...)` when the direction differs from the current one. React Native applies the new
 * direction only on the next app start, so `needsReload` tells you when to reload
 * (`expo-updates` `reloadAsync()`, `react-native-restart`, or a prompt to the user).
 */
export function applyRTL(locale: string, manager: I18nManagerLike = I18nManager as unknown as I18nManagerLike): RTLResult {
  let direction: "ltr" | "rtl" = "ltr";
  try {
    direction = getLocaleDirection(locale);
  } catch {
    // unknown locale: stay LTR
  }
  const wantRTL = direction === "rtl";
  try {
    manager.allowRTL(true);
    if (manager.isRTL !== wantRTL) manager.forceRTL(wantRTL);
  } catch {
    // I18nManager unavailable (e.g. web): report only
  }
  return { direction, isRTL: manager.isRTL, needsReload: manager.isRTL !== wantRTL };
}
