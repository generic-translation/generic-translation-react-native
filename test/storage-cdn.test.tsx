import { Text } from "react-native";
import { describe, expect, it, vi } from "vitest";
import { hashSourceSync } from "@generic-translation/core";
import {
  GenericTranslationProvider,
  cacheKey,
  createMemoryStorage,
  detectDeviceLocales,
  detectStorage,
  intlLocales,
  loadLocaleMap,
  useGenericTranslation,
} from "@generic-translation/react-native";
import { render, settle, text } from "./helpers";

const key = hashSourceSync({ source: "Save" });
function Probe() {
  const t = useGenericTranslation();
  return <Text>{t("Save")}</Text>;
}

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("detectStorage / detectDeviceLocales", () => {
  it("uses AsyncStorage when the module loads (default export or namespace)", async () => {
    const impl = { getItem: vi.fn(async () => "v"), setItem: vi.fn(async () => {}) };
    expect(detectStorage({ asyncStorage: () => ({ default: impl }) })).toBe(impl);
    expect(detectStorage({ asyncStorage: () => impl })).toBe(impl);
  });
  it("falls back to memory storage when missing or malformed", async () => {
    for (const asyncStorage of [() => { throw new Error("Cannot find module"); }, () => ({}), undefined]) {
      const s = detectStorage({ asyncStorage });
      await s.setItem("a", "1");
      expect(await s.getItem("a")).toBe("1");
      expect(await s.getItem("b")).toBeNull();
    }
  });
  it("reads expo-localization, then react-native-localize, then Intl", () => {
    const expo = { getLocales: () => [{ languageTag: "fr-FR" }, { languageTag: "en-US" }] };
    const rn = { getLocales: () => [{ languageTag: "de-DE" }] };
    expect(detectDeviceLocales({ expoLocalization: () => expo, rnLocalize: () => rn })).toEqual(["fr-FR", "en-US"]);
    expect(detectDeviceLocales({ expoLocalization: () => { throw new Error("x"); }, rnLocalize: () => rn })).toEqual(["de-DE"]);
    expect(detectDeviceLocales({ expoLocalization: () => ({ getLocales: () => [] }), rnLocalize: () => ({ default: rn }) })).toEqual(["de-DE"]);
    expect(detectDeviceLocales({})).toEqual(intlLocales());
    expect(intlLocales().length).toBe(1);
  });
});

describe("CDN with on-device cache (stale-while-revalidate)", () => {
  const options = (storage = createMemoryStorage()) => ({
    storage,
    cachePrefix: "generic-translation-translations:",
    projectId: "prj_1",
    baseUrl: "https://api.test",
  });

  it("awaits the CDN on first launch and caches the map", async () => {
    const storage = createMemoryStorage();
    const fetchFn = vi.fn(async () => jsonResponse({ [key]: "Guardar" }));
    const map = await loadLocaleMap("es", { ...options(storage), fetch: fetchFn as unknown as typeof fetch });
    expect(map).toEqual({ [key]: "Guardar" });
    expect(fetchFn).toHaveBeenCalledWith("https://api.test/cdn/prj_1/es.json", expect.anything());
    const saved = JSON.parse((await storage.getItem(cacheKey(options(), "es")))!);
    expect(saved.map).toEqual({ [key]: "Guardar" });
    expect(typeof saved.at).toBe("number");
  });

  it("returns the cached map at once and refreshes in the background", async () => {
    const storage = createMemoryStorage();
    await storage.setItem(cacheKey(options(), "es"), JSON.stringify({ at: 1, map: { [key]: "Guardar (viejo)" } }));
    let release!: () => void;
    const fetchFn = vi.fn(() => new Promise<Response>((res) => (release = () => res(jsonResponse({ [key]: "Guardar (nuevo)" })))));
    const onRefreshed = vi.fn();
    const map = await loadLocaleMap("es", { ...options(storage), fetch: fetchFn as unknown as typeof fetch, onRefreshed });
    expect(map[key]).toBe("Guardar (viejo)");
    expect(onRefreshed).not.toHaveBeenCalled();
    release();
    await vi.waitFor(() => expect(onRefreshed).toHaveBeenCalledWith("es", { [key]: "Guardar (nuevo)" }));
    expect(JSON.parse((await storage.getItem(cacheKey(options(), "es")))!).map[key]).toBe("Guardar (nuevo)");
  });

  it("keeps serving the cache when the revalidation fails", async () => {
    const storage = createMemoryStorage();
    await storage.setItem(cacheKey(options(), "es"), JSON.stringify({ at: 1, map: { [key]: "cached" } }));
    const onError = vi.fn();
    const fetchFn = vi.fn(async () => jsonResponse({ error: "down" }, 503));
    const map = await loadLocaleMap("es", { ...options(storage), fetch: fetchFn as unknown as typeof fetch, onError });
    expect(map[key]).toBe("cached");
    await vi.waitFor(() => expect(onError).toHaveBeenCalled());
  });

  it("layers cache over bundled maps and returns {} when everything fails", async () => {
    const storage = createMemoryStorage();
    await storage.setItem(cacheKey(options(), "es"), JSON.stringify({ at: 1, map: { b: "cache-b" } }));
    const failing = vi.fn(async () => { throw new Error("offline"); });
    const layered = await loadLocaleMap("es", {
      ...options(storage),
      translations: { es: { a: "bundled-a", b: "bundled-b" } },
      fetch: failing as unknown as typeof fetch,
      onError: () => {},
    });
    expect(layered).toEqual({ a: "bundled-a", b: "cache-b" });
    const none = await loadLocaleMap("fr", { ...options(), fetch: failing as unknown as typeof fetch, onError: () => {} });
    expect(none).toEqual({});
  });

  it("a custom loadTranslations replaces every other source", async () => {
    const fetchFn = vi.fn();
    const map = await loadLocaleMap("es", {
      ...options(),
      fetch: fetchFn as unknown as typeof fetch,
      translations: { es: { a: "bundled" } },
      loadTranslations: () => ({ a: "custom" }),
    });
    expect(map).toEqual({ a: "custom" });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("provider: cold start renders from cache, then swaps in the fresh CDN map", async () => {
    const storage = createMemoryStorage();
    await storage.setItem(cacheKey(options(), "es"), JSON.stringify({ at: 1, map: { [key]: "Guardar (viejo)" } }));
    const fetchFn = vi.fn(async () => jsonResponse({ [key]: "Guardar (nuevo)" }));
    const r = await render(
      <GenericTranslationProvider
        locales={["es"]}
        locale="es"
        projectId="prj_1"
        baseUrl="https://api.test"
        fetch={fetchFn as unknown as typeof fetch}
        storage={storage}
      >
        <Probe />
      </GenericTranslationProvider>,
    );
    await settle();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(text(r)).toBe("Guardar (nuevo)");
  });

  it("provider: an offline first launch renders the source text without throwing", async () => {
    const r = await render(
      <GenericTranslationProvider
        locales={["es"]}
        locale="es"
        projectId="prj_1"
        fetch={(async () => { throw new Error("offline"); }) as unknown as typeof fetch}
        storage={createMemoryStorage()}
        onError={() => {}}
      >
        <Probe />
      </GenericTranslationProvider>,
    );
    expect(text(r)).toBe("Save");
  });
});
