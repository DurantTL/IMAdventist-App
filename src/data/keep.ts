import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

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

/** A small value the screens can watch. */
export function store<T>(value: T) {
  const watchers = new Set<() => void>();
  return {
    get: () => value,
    set(next: T) { value = next; for (const w of [...watchers]) w(); },
    watch(w: () => void) { watchers.add(w); return () => { watchers.delete(w); }; },
  };
}
