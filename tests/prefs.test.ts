import { beforeEach, describe, expect, it, vi } from "vitest";
import { forgetPrefs, getPrefs, loadPrefs, setPrefs } from "@/data/prefs";
import { session } from "@/data/session";
import type { Session } from "@/sign-in/types";
const kept = vi.hoisted(() => new Map<string, string>());
vi.mock("react-native", () => ({ Platform: { OS: "web" } }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: { getItem: async (k: string) => kept.get(k) ?? null, setItem: async (k: string, v: string) => { kept.set(k, v); } } }));
vi.mock("expo-secure-store", () => ({})); vi.mock("expo-crypto", () => ({})); vi.mock("expo-auth-session", () => ({})); vi.mock("expo-web-browser", () => ({ maybeCompleteAuthSession: () => {} }));

const now = (personId: string | null) => session.set(personId ? { personId } as Session : null);
const normal = { theme: "auto", text: "normal", side: "clubs" };
const restart = async (saved: unknown) => { kept.set("prefs", JSON.stringify(saved)); await loadPrefs(); };

describe("how the app looks", () => {
  beforeEach(async () => { now(null); await restart({}); });
  it("belongs to one person, and waits for them to come back", () => {
    now("pat"); setPrefs({ text: "largest", theme: "dark" });
    now("skyler"); expect(getPrefs()).toEqual(normal); setPrefs({ side: "camp" });
    now(null); expect(getPrefs()).toEqual(normal);
    now("pat"); expect(getPrefs()).toEqual({ theme: "dark", text: "largest", side: "clubs" });
  });
  it("is still theirs after a restart", async () => {
    now("pat"); setPrefs({ text: "large" }); const saved = JSON.parse(kept.get("prefs")!);
    await restart({}); expect(getPrefs()).toEqual(normal); await restart(saved); expect(getPrefs().text).toBe("large");
  });
  it("from an older app goes to whoever is signed in", async () => {
    now("pat"); await restart({ theme: "dark", text: "largest", side: "clubs" }); expect(getPrefs().text).toBe("largest");
    now("skyler"); expect(getPrefs()).toEqual(normal);
  });
  it("goes with a deleted account, and only twenty people are kept", () => {
    now("pat"); setPrefs({ text: "large" }); forgetPrefs(); expect(kept.get("prefs")).toBe("{}");
    for (let i = 0; i < 25; i++) { now(`p${i}`); setPrefs({ text: "large" }); }
    expect(Object.keys(JSON.parse(kept.get("prefs")!))).toHaveLength(20); expect(getPrefs().text).toBe("large");
  });
});
