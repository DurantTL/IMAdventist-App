import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { config } from "@/config";

/** Ordinary storage for things that are not secret. */
export const keep = {
  async read<T>(key: string): Promise<T | null> { try { const v = await AsyncStorage.getItem(key); return v ? JSON.parse(v) as T : null; } catch { return null; } },
  write: (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {}),
  drop: (key: string) => AsyncStorage.removeItem(key).catch(() => {}),
};

/** The phone's secure storage, in pieces because some iPhones refuse long values. A browser has none, so nothing is kept there. */
const PIECE = 1800;
const secure = Platform.OS !== "web";
export const vault = {
  async read<T>(key: string): Promise<T | null> {
    if (!secure) return null;
    try {
      const n = Number(await SecureStore.getItemAsync(`${key}.n`));
      if (!n) return null;
      const parts = await Promise.all(Array.from({ length: n }, (_, i) => SecureStore.getItemAsync(`${key}.${i}`)));
      return JSON.parse(parts.join("")) as T;
    } catch { return null; }
  },
  async write(key: string, value: unknown) {
    if (!secure) return;
    const text = JSON.stringify(value);
    const n = Math.ceil(text.length / PIECE);
    const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
    for (let i = 0; i < n; i++) await SecureStore.setItemAsync(`${key}.${i}`, text.slice(i * PIECE, (i + 1) * PIECE), options);
    await SecureStore.setItemAsync(`${key}.n`, String(n), options);
  },
  async drop(key: string) {
    if (!secure) return;
    const n = Number(await SecureStore.getItemAsync(`${key}.n`));
    await SecureStore.deleteItemAsync(`${key}.n`);
    for (let i = 0; i < n; i++) await SecureStore.deleteItemAsync(`${key}.${i}`);
  },
};

let key: Promise<Crypto.AESEncryptionKey> | null = null;
const deviceKey = () => (key ??= (async () => {
  const have = await SecureStore.getItemAsync("device-key");
  if (have) return Crypto.AESEncryptionKey.import(have, "hex");
  const made = await Crypto.AESEncryptionKey.generate();
  await SecureStore.setItemAsync("device-key", await made.encoded("hex"), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  return made;
})().catch((e) => { key = null; throw e; }));
let line: Promise<unknown> = Promise.resolve();
/** Saves happen one after another, so an older save never lands on top of a newer one. */
const inLine = <T>(job: () => Promise<T>) => { const next = line.then(job, job); line = next.catch(() => {}); return next; };

/**
 * Saved screens and unsent work, encrypted with a key that stays in the phone's secure storage. A
 * browser has nowhere safe for a key, so there only practice data is kept.
 */
export const sealed = {
  async getItem(name: string): Promise<string | null> {
    try {
      const text = await AsyncStorage.getItem(name);
      if (!text || !secure) return config.practice ? text : null;
      return new TextDecoder().decode(await Crypto.aesDecryptAsync(Crypto.AESSealedData.fromCombined(text), await deviceKey()) as Uint8Array);
    } catch { return null; }
  },
  setItem: (name: string, text: string) => inLine(async () => {
    if (!secure) { if (config.practice) await AsyncStorage.setItem(name, text); return; }
    const shut = await Crypto.aesEncryptAsync(new TextEncoder().encode(text), await deviceKey());
    await AsyncStorage.setItem(name, await shut.combined("base64") as string);
  }),
  removeItem: (name: string) => inLine(() => AsyncStorage.removeItem(name)),
};

/** A small value the screens can watch. */
export function store<T>(value: T) {
  const watchers = new Set<() => void>();
  return {
    get: () => value,
    set(next: T) { value = next; for (const w of [...watchers]) w(); },
    watch(w: () => void) { watchers.add(w); return () => { watchers.delete(w); }; },
  };
}
