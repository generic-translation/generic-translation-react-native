/** The part of AsyncStorage (and `MMKV`-style wrappers) that Generic Translation uses. Sync or async. */
export interface StorageAdapter {
  getItem(key: string): Promise<string | null | undefined> | string | null | undefined;
  setItem(key: string, value: string): Promise<unknown> | unknown;
  removeItem?(key: string): Promise<unknown> | unknown;
}

/** Non-persistent storage; used when no AsyncStorage is installed. */
export function createMemoryStorage(initial: Record<string, string> = {}): StorageAdapter {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key)! : null),
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

/** Loaders for the optional peer modules. Overridable so detection is testable. */
export interface OptionalModules {
  asyncStorage?: () => unknown;
  expoLocalization?: () => unknown;
  rnLocalize?: () => unknown;
}

declare const require: ((id: string) => unknown) | undefined;

// The `require` calls must be literal and sit directly inside a `try` block so Metro treats the
// peers as optional dependencies (`resolver.allowOptionalDependencies`, on by default in the
// Expo and React Native CLI configs) instead of failing the bundle when one is not installed.
export const defaultModules: Required<OptionalModules> = {
  asyncStorage: () => {
    try {
      return require!("@react-native-async-storage/async-storage");
    } catch {
      return undefined;
    }
  },
  expoLocalization: () => {
    try {
      return require!("expo-localization");
    } catch {
      return undefined;
    }
  },
  rnLocalize: () => {
    try {
      return require!("react-native-localize");
    } catch {
      return undefined;
    }
  },
};

export function tryLoad(loader: (() => unknown) | undefined): unknown {
  if (!loader) return undefined;
  try {
    const mod = loader() as { default?: unknown } | undefined;
    return mod && typeof mod === "object" && "default" in mod && mod.default !== undefined ? mod.default : mod;
  } catch {
    return undefined;
  }
}

function isStorage(value: unknown): value is StorageAdapter {
  return (
    !!value &&
    typeof (value as StorageAdapter).getItem === "function" &&
    typeof (value as StorageAdapter).setItem === "function"
  );
}

/** `@react-native-async-storage/async-storage` when installed, otherwise in-memory storage. */
export function detectStorage(modules: OptionalModules = defaultModules): StorageAdapter {
  const found = tryLoad(modules.asyncStorage);
  return isStorage(found) ? found : createMemoryStorage();
}
