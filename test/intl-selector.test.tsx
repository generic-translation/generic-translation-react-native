import { act } from "react-test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocaleSelector, GenericTranslationProvider, checkIntlSupport, createMemoryStorage, useLocale } from "@generic-translation/react-native";
import { Text } from "react-native";
import { installIntlPolyfills, polyfillLoaders } from "@generic-translation/react-native/polyfills";
import { render, settle, text } from "./helpers";

afterEach(() => vi.unstubAllGlobals());

describe("checkIntlSupport", () => {
  it("reports a complete runtime", () => {
    const result = checkIntlSupport({ locales: ["en", "fr"] });
    expect(result.ok).toBe(true);
    expect(result.missing).toEqual([]);
    expect(result.hermes).toBe(false);
    expect(result.unsupportedLocales).toEqual({});
  });
  it("lists what a minimal Intl (like an older Hermes) lacks", () => {
    const real = Intl;
    vi.stubGlobal("Intl", {
      NumberFormat: real.NumberFormat,
      DateTimeFormat: real.DateTimeFormat,
      Collator: real.Collator,
      getCanonicalLocales: real.getCanonicalLocales,
    });
    const result = checkIntlSupport();
    expect(result.ok).toBe(false);
    expect(result.missing).toEqual(["Locale", "PluralRules", "RelativeTimeFormat", "ListFormat", "DisplayNames"]);
    expect(result.supported.NumberFormat).toBe(true);
  });
  it("flags locales without data", () => {
    const real = Intl;
    vi.stubGlobal("Intl", Object.assign(Object.create(real), { PluralRules: class extends real.PluralRules { static supportedLocalesOf() { return ["en"]; } } }));
    expect(checkIntlSupport({ locales: ["en", "fr"] }).unsupportedLocales.PluralRules).toEqual(["fr"]);
  });
  it("detects Hermes", () => {
    vi.stubGlobal("HermesInternal", {});
    expect(checkIntlSupport().hermes).toBe(true);
  });
});

describe("polyfills", () => {
  const loaders = (installed: string[], calls: string[]) =>
    Object.fromEntries(
      Object.entries(polyfillLoaders).map(([feature, { pkg }]) => [
        feature,
        {
          pkg,
          load: () => {
            if (!installed.includes(pkg)) throw new Error("Cannot find module");
            calls.push(feature);
          },
        },
      ]),
    ) as typeof polyfillLoaders;

  it("loads only the installed packages for features the runtime lacks", () => {
    const calls: string[] = [];
    const missing = new Set(["PluralRules", "Locale", "DisplayNames"]);
    const supported = Object.fromEntries(Object.keys(polyfillLoaders).map((f) => [f, !missing.has(f)])) as Record<string, boolean>;
    const report = installIntlPolyfills(loaders(["@formatjs/intl-pluralrules", "@formatjs/intl-locale", "@formatjs/intl-numberformat"], calls), () => ({ supported }) as never);
    expect(calls).toEqual(["Locale", "PluralRules"]);
    expect(report.loaded).toEqual(["Locale", "PluralRules"]);
    expect(report.notInstalled).toEqual([{ feature: "DisplayNames", pkg: "@formatjs/intl-displaynames" }]);
    expect(report.alreadySupported).toContain("NumberFormat");
  });
  it("does nothing on a complete runtime", () => {
    const calls: string[] = [];
    const report = installIntlPolyfills(loaders(Object.values(polyfillLoaders).map((l) => l.pkg), calls));
    expect(calls).toEqual([]);
    expect(report.loaded).toEqual([]);
  });
});

describe("LocaleSelector", () => {
  function Current() {
    return <Text testID="current">{useLocale()}</Text>;
  }
  const setup = (selector: React.ReactNode) =>
    render(
      <GenericTranslationProvider locales={["es", "ar"]} storage={createMemoryStorage()} getDeviceLocales={() => []} loadTranslations={() => ({})}>
        <Current />
        {selector}
      </GenericTranslationProvider>,
    );

  it("lists languages in their own names as accessible radios and switches on press", async () => {
    const onChange = vi.fn();
    const r = await setup(<LocaleSelector testID="sel" onChange={onChange} />);
    const group = r.root.findByProps({ accessibilityRole: "radiogroup" });
    expect(group.props.accessibilityLabel).toBe("Language");
    const radios = r.root.findAllByProps({ accessibilityRole: "radio" }).filter((n) => typeof n.type === "string");
    expect(radios.map((n) => n.props.accessibilityLabel)).toEqual(["English", "Español", "العربية"]);
    expect(radios.map((n) => n.props.accessibilityState.selected)).toEqual([true, false, false]);
    expect(radios[1]!.props.accessibilityLanguage).toBe("es");
    await act(async () => radios[1]!.props.onPress());
    await settle();
    expect(text(r)).toContain("es");
    expect(onChange).toHaveBeenCalledWith("es");
    const after = r.root.findAllByProps({ accessibilityRole: "radio" }).filter((n) => typeof n.type === "string");
    expect(after.map((n) => n.props.accessibilityState.selected)).toEqual([false, true, false]);
  });

  it("supports custom names, emoji and a restricted list", async () => {
    const r = await setup(<LocaleSelector locales={["es"]} names={{ es: "Español!" }} showEmoji />);
    const radios = r.root.findAllByProps({ accessibilityRole: "radio" }).filter((n) => typeof n.type === "string");
    expect(radios).toHaveLength(1);
    expect(radios[0]!.props.accessibilityLabel).toMatch(/^\S+ Español!$/u);
  });

  it("modal variant: a button opens a sheet with the options and a close button", async () => {
    const r = await setup(<LocaleSelector variant="modal" testID="sel" accessibilityLabel="Idioma" closeLabel="Cerrar" />);
    expect(r.root.findAllByType("Modal" as never)).toHaveLength(0);
    const trigger = r.root.findByProps({ testID: "sel-trigger" });
    expect(trigger.props.accessibilityRole).toBe("button");
    expect(trigger.props.accessibilityLabel).toBe("Idioma: English");
    await act(async () => trigger.props.onPress());
    expect(r.root.findAllByType("Modal" as never)).toHaveLength(1);
    const radios = r.root.findAllByProps({ accessibilityRole: "radio" }).filter((n) => typeof n.type === "string");
    await act(async () => radios[2]!.props.onPress());
    await settle();
    expect(r.root.findAllByType("Modal" as never)).toHaveLength(0);
    expect(r.root.findByProps({ testID: "current" }).props.children).toBe("ar");
  });
});
