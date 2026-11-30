import { act } from "react-test-renderer";
import { useEffect } from "react";
import { I18nManager } from "react-native";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as ReactSurface from "@generic-translation/react";
import { hashSourceSync } from "@generic-translation/core";
import * as Native from "@generic-translation/react-native";
import {
  GenericTranslationProvider,
  T,
  Var,
  Num,
  Plural,
  createMemoryStorage,
  serializeChildren,
  useGenericTranslation,
  useLocale,
  useLocaleDirection,
  useRTLReloadNeeded,
  useSetLocale,
  type StorageAdapter,
} from "@generic-translation/react-native";
import { Text } from "react-native";
import { render, settle, shape, text } from "./helpers";

const h = (source: string, context?: string) => hashSourceSync(context ? { source, context } : { source });

function Probe({ onLocale }: { onLocale?: (l: string) => void }) {
  const locale = useLocale();
  const t = useGenericTranslation();
  useEffect(() => onLocale?.(locale), [locale, onLocale]);
  return (
    <Text>
      {locale}|{t("Save")}|{t("{n, plural, one {# item} other {# items}}", { n: 2 })}
    </Text>
  );
}

const es = { [h("Save")]: "Guardar", [h("{n, plural, one {# item} other {# items}}")]: "{n, plural, one {# elemento} other {# elementos}}" };

beforeEach(() => {
  I18nManager.isRTL = false;
  vi.mocked(I18nManager.allowRTL).mockClear();
  vi.mocked(I18nManager.forceRTL).mockClear();
});

describe("surface", () => {
  it("re-exports the @generic-translation/react components unmodified", () => {
    expect(Native.T).toBe(ReactSurface.T);
    expect(Native.Var).toBe(ReactSurface.Var);
    expect(Native.Plural).toBe(ReactSurface.Plural);
    expect(Native.useGenericTranslation).toBe(ReactSurface.useGenericTranslation);
    expect(Native.GenericTranslationContext).toBe(ReactSurface.GenericTranslationContext);
    expect(Native.serializeChildren).toBe(ReactSurface.serializeChildren);
    expect(Native.GenericTranslationProvider).not.toBe(ReactSurface.GenericTranslationProvider);
    expect(Native.LocaleSelector).not.toBe(ReactSurface.LocaleSelector);
  });
});

describe("GenericTranslationProvider (native)", () => {
  it("renders the fallback, then children in the default locale", async () => {
    const r = await render(
      <GenericTranslationProvider getDeviceLocales={() => []} fallback={<Text>splash</Text>} storage={createMemoryStorage()}>
        <Probe />
      </GenericTranslationProvider>,
    );
    expect(text(r)).toBe("en|Save|2 items");
  });

  it("shows the fallback while storage is slow", async () => {
    let release!: () => void;
    const slow: StorageAdapter = { getItem: () => new Promise((res) => (release = () => res(null))), setItem: () => {} };
    const r = await render(
      <GenericTranslationProvider getDeviceLocales={() => []} storage={slow} fallback={<Text>splash</Text>}>
        <Probe />
      </GenericTranslationProvider>,
    );
    expect(text(r)).toBe("splash");
    await act(async () => release());
    await settle();
    expect(text(r)).toBe("en|Save|2 items");
  });

  it("negotiates the device locale (fr-CA -> fr, region fallbacks) and loads bundled maps (sync, async, module)", async () => {
    const mk = async (translations: Record<string, unknown>, device: string[]) => {
      const r = await render(
        <GenericTranslationProvider
          defaultLocale="en"
          locales={["es", "fr"]}
          storage={createMemoryStorage()}
          getDeviceLocales={() => device}
          translations={translations as never}
        >
          <Probe />
        </GenericTranslationProvider>,
      );
      return text(r);
    };
    expect(await mk({ es: () => es }, ["es-MX", "en"])).toBe("es|Guardar|2 elementos");
    expect(await mk({ es: async () => es }, ["de", "es-419"])).toBe("es|Guardar|2 elementos");
    expect(await mk({ es: () => Promise.resolve({ default: es }) }, ["es"])).toBe("es|Guardar|2 elementos");
    expect(await mk({ es }, ["es"])).toBe("es|Guardar|2 elementos");
    expect(await mk({ es }, ["ja", "ko"])).toBe("en|Save|2 items");
  });

  it("prefers the stored locale over the device locale", async () => {
    const storage = createMemoryStorage({ "generic-translation-locale": "es" });
    const r = await render(
      <GenericTranslationProvider locales={["es", "fr"]} storage={storage} getDeviceLocales={() => ["fr"]} translations={{ es }}>
        <Probe />
      </GenericTranslationProvider>,
    );
    expect(text(r)).toContain("es|Guardar");
  });

  it("supports async device locale providers and tolerates throwing ones", async () => {
    const a = await render(
      <GenericTranslationProvider locales={["es"]} storage={createMemoryStorage()} getDeviceLocales={async () => ["es"]} translations={{ es }}>
        <Probe />
      </GenericTranslationProvider>,
    );
    expect(text(a)).toContain("es|");
    const b = await render(
      <GenericTranslationProvider locales={["es"]} storage={createMemoryStorage()} getDeviceLocales={() => { throw new Error("boom"); }}>
        <Probe />
      </GenericTranslationProvider>,
    );
    expect(text(b)).toContain("en|");
  });

  it("setLocale loads the map, persists the choice, notifies, and reports loading", async () => {
    const storage = createMemoryStorage();
    const setItem = vi.spyOn(storage, "setItem");
    const onLocaleChange = vi.fn();
    let release!: () => void;
    let setLocale!: (l: string) => Promise<void>;
    let loadingSeen = false;
    function Controls() {
      setLocale = useSetLocale();
      const ctx = Native.useGenericTranslationContext();
      if (ctx.isLoading) loadingSeen = true;
      return null;
    }
    const r = await render(
      <GenericTranslationProvider
        locales={["es", "fr"]}
        storage={storage}
        getDeviceLocales={() => []}
        onLocaleChange={onLocaleChange}
        loadTranslations={(l) => new Promise((res) => { if (l === "es") release = () => res(es); else res({}); })}
      >
        <Controls />
        <Probe />
      </GenericTranslationProvider>,
    );
    expect(text(r)).toBe("en|Save|2 items");
    let done!: Promise<void>;
    await act(async () => {
      done = setLocale("es-MX");
    });
    expect(loadingSeen).toBe(true);
    expect(text(r)).toBe("en|Save|2 items"); // old locale until the new map is ready: no flash
    await act(async () => {
      release();
      await done;
    });
    await settle();
    expect(text(r)).toBe("es|Guardar|2 elementos");
    expect(setItem).toHaveBeenCalledWith("generic-translation-locale", "es");
    expect(onLocaleChange).toHaveBeenLastCalledWith("es");
    await act(async () => setLocale("xx-unknown"));
    expect(text(r)).toContain("es|");
  });

  it("restores a persisted choice on the next launch", async () => {
    const storage = createMemoryStorage();
    let setLocale!: (l: string) => Promise<void>;
    function Controls() {
      setLocale = useSetLocale();
      return null;
    }
    const props = { locales: ["es"], storage, getDeviceLocales: () => ["en"], translations: { es } };
    const first = await render(<GenericTranslationProvider {...props}><Controls /><Probe /></GenericTranslationProvider>);
    await act(async () => setLocale("es"));
    await settle();
    await settle();
    act(() => first.unmount());
    const second = await render(<GenericTranslationProvider {...props}><Probe /></GenericTranslationProvider>);
    expect(text(second)).toBe("es|Guardar|2 elementos");
  });

  it("falls back to in-memory storage when AsyncStorage is not installed", async () => {
    const r = await render(
      <GenericTranslationProvider locales={["es"]} getDeviceLocales={() => ["es"]} translations={{ es }}>
        <Probe />
      </GenericTranslationProvider>,
    );
    expect(text(r)).toContain("es|");
  });

  it("does not touch DOM globals", async () => {
    expect(typeof (globalThis as { document?: unknown }).document).toBe("undefined");
    expect(typeof (globalThis as { window?: unknown }).window).toBe("undefined");
    await render(
      <GenericTranslationProvider locales={["es"]} getDeviceLocales={() => ["es"]} translations={{ es }}>
        <Probe />
      </GenericTranslationProvider>,
    );
  });

  it("exposes text direction", async () => {
    function Dir() {
      return <Text>{useLocaleDirection()}</Text>;
    }
    const r = await render(
      <GenericTranslationProvider locales={["ar"]} locale="ar" storage={createMemoryStorage()}>
        <Dir />
      </GenericTranslationProvider>,
    );
    expect(text(r)).toBe("rtl");
  });
});

describe("<T> in React Native", () => {
  const source = (
    <>
      Hello <Text testID="bold">world</Text>, <Text testID="it">friend</Text>!
    </>
  );
  const message = serializeChildren(source)!;

  it("serializes nested <Text> as numbered tags", () => {
    expect(message.message).toBe("Hello <0>world</0>, <1>friend</1>!");
  });

  it("renders the source with nested Text intact", async () => {
    const r = await render(
      <GenericTranslationProvider storage={createMemoryStorage()} getDeviceLocales={() => []}>
        <Text testID="root">
          <T>{source}</T>
        </Text>
      </GenericTranslationProvider>,
    );
    expect(shape(r)).toBe("Text(root)[Hello Text(bold)[world], Text(it)[friend]!]");
  });

  it("applies translations that reorder tags, keeping each Text's props", async () => {
    const translations = {
      es: { [message.hash]: "Hola, <1>amigo</1> y <0>mundo</0>!" },
    };
    const r = await render(
      <GenericTranslationProvider locales={["es"]} locale="es" storage={createMemoryStorage()} translations={translations}>
        <Text testID="root">
          <T>{source}</T>
        </Text>
      </GenericTranslationProvider>,
    );
    expect(shape(r)).toBe("Text(root)[Hola, Text(it)[amigo] y Text(bold)[mundo]!]");
  });

  it("handles Var, Num and Plural inside Text", async () => {
    const tree = (
      <>
        <Var name="who">Ana</Var> has{" "}
        <Plural n={2} one="one task">
          <Num>{2}</Num> tasks
        </Plural>
      </>
    );
    const m = serializeChildren(tree)!;
    const translations = { es: { [m.hash]: "{who} tiene {n, plural, one {una tarea} other {{v0, number} tareas}}" } };
    const r = await render(
      <GenericTranslationProvider locales={["es"]} locale="es" storage={createMemoryStorage()} translations={translations}>
        <Text testID="root">
          <T>{tree}</T>
        </Text>
      </GenericTranslationProvider>,
    );
    expect(shape(r)).toBe("Text(root)[Ana tiene 2 tareas]");
  });

  it("ignores a translation with missing tags", async () => {
    const translations = { es: { [message.hash]: "Hola <0>mundo</0>" } };
    const r = await render(
      <GenericTranslationProvider locales={["es"]} locale="es" storage={createMemoryStorage()} translations={translations}>
        <Text testID="root">
          <T>{source}</T>
        </Text>
      </GenericTranslationProvider>,
    );
    expect(text(r)).toBe("Hello world, friend!");
  });
});

describe("RTL", () => {
  it("applies native RTL when opted in and reports that a reload is needed", async () => {
    const onRTLChange = vi.fn();
    let needsReload: boolean | undefined;
    function Reload() {
      needsReload = useRTLReloadNeeded();
      return null;
    }
    await render(
      <GenericTranslationProvider locales={["ar"]} locale="ar" applyRTL onRTLChange={onRTLChange} storage={createMemoryStorage()}>
        <Reload />
      </GenericTranslationProvider>,
    );
    expect(I18nManager.allowRTL).toHaveBeenCalledWith(true);
    expect(I18nManager.forceRTL).toHaveBeenCalledWith(true);
    expect(onRTLChange).toHaveBeenCalledWith({ direction: "rtl", isRTL: false, needsReload: true });
    expect(needsReload).toBe(true);
  });

  it("does nothing without the opt-in", async () => {
    await render(
      <GenericTranslationProvider locales={["ar"]} locale="ar" storage={createMemoryStorage()}>
        <Text>x</Text>
      </GenericTranslationProvider>,
    );
    expect(I18nManager.allowRTL).not.toHaveBeenCalled();
  });

  it("applyRTL(): no reload needed when the direction already matches", () => {
    const manager = { isRTL: true, allowRTL: vi.fn(), forceRTL: vi.fn() };
    expect(Native.applyRTL("ar", manager)).toEqual({ direction: "rtl", isRTL: true, needsReload: false });
    expect(manager.forceRTL).not.toHaveBeenCalled();
    expect(Native.applyRTL("en", manager)).toEqual({ direction: "ltr", isRTL: true, needsReload: true });
    expect(manager.forceRTL).toHaveBeenCalledWith(false);
  });
});
