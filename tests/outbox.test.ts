import { describe, expect, it } from "vitest";
import { Refusal } from "@/contract/core";
import { NoSignal } from "@/data/http";
import { Outbox, type Waiting } from "@/data/outbox";

function make(keepHealth = false) {
  const t = { signal: false, sent: [] as string[], saved: [] as Waiting[], person: "noel", refuse: "", error: null as Error | null, only: "", steps: 0 };
  const box = new Outbox({ keepHealth, needsStep: () => { t.steps++; }, person: () => t.person, save: (l) => { t.saved = l; }, changed: () => {}, send: async (w) => { if (!t.signal) throw new NoSignal(); if (t.error && (!t.only || t.only === w.system)) throw t.error; if (t.refuse === w.id) throw new Refusal("Already recorded as given today."); t.sent.push(w.id); } });
  const add = (id: string, health = false, system: "camp" | "events" = "camp") => box.add({ id, person: t.person, system, name: "recordDose", input: { rid: id }, label: id, health });
  return { t, box, add };
}
describe("work done without a signal", () => {
  it("waits, then goes out in order", async () => {
    const { t, box, add } = make(); add("a"); add("b"); add("c");
    expect(await box.flush()).toBe(0); expect(box.list).toHaveLength(3);
    t.signal = true; expect(await box.flush()).toBe(3); expect(t.sent).toEqual(["a", "b", "c"]); expect(t.saved).toEqual([]);
  });
  it("goes out only for the person who did it", async () => {
    const { t, box, add } = make(); add("a"); t.signal = true; t.person = "sam";
    expect(await box.flush()).toBe(0); t.person = "noel"; expect(await box.flush()).toBe(1);
  });
  it("lists what was turned down and carries on with the rest", async () => {
    const { t, box, add } = make(); add("a"); add("b"); t.signal = true; t.refuse = "a";
    await box.flush(); expect(t.sent).toEqual(["b"]); expect(box.list).toMatchObject([{ id: "a", refused: "Already recorded as given today." }]);
  });
  it("does not write health work to the device unless that is approved", () => {
    const off = make(false); off.add("a", true); off.add("b"); expect(off.t.saved.map((w) => w.id)).toEqual(["b"]); expect(off.box.list).toHaveLength(2);
    const on = make(true); on.add("a", true); expect(on.t.saved).toHaveLength(1);
  });
  it("does not send twice when asked twice at once", async () => {
    const { t, box, add } = make(); add("a"); t.signal = true; await Promise.all([box.flush(), box.flush()]); expect(t.sent).toEqual(["a"]);
  });
  it("lets one system go on when the other is down", async () => {
    const { t, box, add } = make(); add("a"); add("b", false, "events"); t.signal = true; t.error = new Refusal("Oops", "SERVER_ERROR", 500); t.only = "camp";
    await box.flush(); expect(t.sent).toEqual(["b"]); expect(box.list).toMatchObject([{ id: "a", refused: null, tries: 1 }]);
  });
  it("asks a person after the server keeps failing, and can try again", async () => {
    const { t, box, add } = make(); add("a"); add("b"); t.signal = true; t.error = new Refusal("Oops", "SERVER_ERROR", 500);
    for (let i = 0; i < 15; i++) await box.flush();
    expect(box.list[0]!.refused).toMatch(/could not save/); t.error = null; await box.flush(); expect(t.sent).toEqual(["b"]);
    box.again("a"); await box.flush(); expect(t.sent).toEqual(["b", "a"]);
  });
  it("does not repeat work the server may have done", async () => { const { t, box, add } = make(); add("a"); t.signal = true; t.error = new Refusal("x", "MISMATCH", 500); await box.flush(); t.error = null; await box.flush(); expect(t.sent).toEqual([]); expect(box.list[0]!.refused).toMatch(/may have been saved/); });
  it("keeps work and asks for the second step", async () => { const { t, box, add } = make(); add("a"); t.signal = true; t.error = new Refusal("x", "STEP_UP_REQUIRED", 403); await box.flush(); expect(t.steps).toBe(1); expect(box.list[0]!.refused).toBeNull(); });
  it("keeps work when the account is on hold or the sign-in needs one more step", async () => { for (const code of ["SIGN_IN_STEP_REQUIRED", "ACCOUNT_ON_HOLD", "RATE_LIMITED"]) { const { t, box, add } = make(); add("a"); t.signal = true; t.error = new Refusal("x", code, code === "RATE_LIMITED" ? 429 : 403); await box.flush(); expect(box.list[0]!.refused, code).toBeNull(); t.error = null; await box.flush(); expect(t.sent, code).toEqual(["a"]); } });
});
