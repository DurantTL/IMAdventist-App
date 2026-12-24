import { describe, expect, it } from "vitest";
import { Refusal } from "@/contract/core";
import { NoSignal } from "@/data/http";
import { Outbox, type Waiting } from "@/data/outbox";

function make(keepHealth = false) {
  const t = { signal: false, sent: [] as string[], saved: [] as Waiting[], person: "noel", refuse: "" };
  const box = new Outbox({ keepHealth, person: () => t.person, save: (l) => { t.saved = l; }, changed: () => {}, send: async (w) => { if (!t.signal) throw new NoSignal(); if (t.refuse === w.id) throw new Refusal("Already recorded as given today."); t.sent.push(w.id); } });
  const add = (id: string, health = false) => box.add({ id, person: t.person, system: "camp", name: "recordDose", input: { rid: id }, label: id, health });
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
});
