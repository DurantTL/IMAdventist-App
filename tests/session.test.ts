import { afterEach, describe, expect, it, vi } from "vitest";
import { finishStep, renew, session, setSession, systemToken } from "@/data/session";
import type { Session } from "@/sign-in/types";
vi.mock("react-native", () => ({ Platform: { OS: "web" } }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: {} }));
vi.mock("expo-secure-store", () => ({})); vi.mock("expo-crypto", () => ({})); vi.mock("expo-auth-session", () => ({})); vi.mock("expo-web-browser", () => ({ maybeCompleteAuthSession: () => {} }));

const made = (personId: string, more: Partial<Session> = {}): Session => ({ personId, name: personId, access: `${personId}-1`, idToken: null, refresh: "r", expiresAt: Date.now() + 9e6, way: "password", steppedUpAt: 0, ...more });
const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const fresh = { personId: "ann", name: "ann", access: "ann-2", refresh: "r2", expiresIn: 3600, steppedUp: false };
afterEach(() => { vi.unstubAllGlobals(); });

describe("renewing a sign-in", () => {
  it("does not bring back someone who signed out meanwhile", async () => {
    let go!: (r: Response) => void; vi.stubGlobal("fetch", () => new Promise<Response>((r) => { go = r; }));
    await setSession(made("ann")); const waiting = renew(); await setSession(made("bob")); go(answer(200, fresh)); await waiting;
    expect(session.get()?.personId).toBe("bob");
  });
  it("marks it ended when refused, and keeps it when there is no signal", async () => {
    await setSession(made("ann")); vi.stubGlobal("fetch", async () => { throw new Error("offline"); });
    await expect(renew()).rejects.toThrow(); expect(session.get()?.ended).toBeUndefined();
    vi.stubGlobal("fetch", async () => answer(400, { error: { message: "no" } })); expect(await renew()).toBe(false); expect(session.get()).toMatchObject({ personId: "ann", ended: true });
  });
  it("keeps a second step that finished first", async () => {
    await setSession(made("ann", { steppedUpAt: 5 })); vi.stubGlobal("fetch", async () => answer(200, fresh)); expect(await renew()).toBe(true); expect(session.get()).toMatchObject({ access: "ann-2", steppedUpAt: 5 });
  });
  it("gives no token to work that belongs to someone else", async () => { await setSession(made("bob")); expect(await systemToken("events", "ann")).toBeNull(); });
  it("drops a second step that finished for someone who left", async () => { const a = made("ann"); await setSession(made("bob")); await finishStep(a, { ...a, steppedUpAt: 9 }); expect(session.get()?.personId).toBe("bob"); });
});
