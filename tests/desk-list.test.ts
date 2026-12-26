import { beforeEach, describe, expect, it, vi } from "vitest";
import { Refusal } from "@/contract/core";
import { openDesk, queries } from "@/data/app";
import { NoSignal } from "@/data/http";
import { session } from "@/data/session";
import { practiceEvents } from "@/practice/events";
import type { Session } from "@/sign-in/types";
const kept = vi.hoisted(() => new Map<string, string>());
vi.mock("react-native", () => ({ Platform: { OS: "web" }, AppState: { currentState: "active", addEventListener: () => {} }, useWindowDimensions: () => ({ width: 1, height: 1 }) }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: { getItem: async (k: string) => kept.get(k) ?? null, setItem: async (k: string, v: string) => { kept.set(k, v); }, removeItem: async (k: string) => { kept.delete(k); } } }));
vi.mock("@react-native-community/netinfo", () => ({ default: {} }));
vi.mock("expo-secure-store", () => ({})); vi.mock("expo-crypto", () => ({})); vi.mock("expo-auth-session", () => ({})); vi.mock("expo-web-browser", () => ({ maybeCompleteAuthSession: () => {} }));

const key = ["taylor", "events", "desk", { eventId: "honors" }], tick = () => new Promise((r) => setTimeout(r, 5));
const read = (queryFn: () => unknown) => queries.fetchQuery({ queryKey: key, queryFn: async () => queryFn(), retry: false, staleTime: 0 });
const list = () => practiceEvents().run("taylor", "desk", { eventId: "honors" });
const signedIn = (personId: string) => session.set({ personId, way: "practice", steppedUpAt: 0 } as Session);

describe("the check-in list on the phone", () => {
  beforeEach(async () => { kept.clear(); queries.clear(); signedIn("taylor"); await read(list); await tick(); });
  it("opens again after a restart, for the same person", async () => {
    expect(kept.get("desk-list")).toContain("Quinn T."); queries.clear();
    await openDesk(); expect(JSON.stringify(queries.getQueryData(key))).toContain("Quinn T.");
  });
  it("goes when someone else is signed in, or no one is", async () => {
    queries.clear(); signedIn("dana"); await openDesk(); await tick(); expect(kept.has("desk-list")).toBe(false); expect(queries.getQueryData(key)).toBeUndefined();
  });
  it("goes when the event is over", async () => {
    const saved = JSON.parse(kept.get("desk-list")!); saved.data.event.endsAt = "2020-01-01T00:00:00.000Z"; kept.set("desk-list", JSON.stringify(saved)); queries.clear();
    await openDesk(); await tick(); expect(kept.has("desk-list")).toBe(false); expect(queries.getQueryData(key)).toBeUndefined();
  });
  it("goes when this person may no longer see it, and stays when there is only no signal", async () => {
    await read(() => { throw new NoSignal(); }).catch(() => {}); await tick(); expect(kept.has("desk-list")).toBe(true); expect(queries.getQueryData(key)).toBeDefined();
    await read(() => { throw new Refusal("No.", "NOT_ALLOWED", 403); }).catch(() => {}); await tick(); expect(kept.has("desk-list")).toBe(false); expect(queries.getQueryData(key)).toBeUndefined();
  });
});
