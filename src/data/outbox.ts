import { Refusal } from "@/contract/core";
import type { SystemName } from "@/sign-in/types";
import { NoSignal } from "./http";

export type Waiting = {
  id: string; person: string; system: SystemName; name: string; input: Record<string, unknown>; label: string; at: number;
  /** True for health information, which may only be saved on the device when that has been approved. */
  health: boolean;
  /** What the system said when it turned this down. It stays listed until a person deals with it. */
  refused: string | null;
  /** How often the server failed on it. */
  tries?: number;
};
type Deps = {
  send: (w: Waiting) => Promise<unknown>;
  person: () => string | null;
  save: (list: Waiting[]) => void;
  keepHealth: boolean;
  needsStep: () => void;
  changed: (list: Waiting[], sent: number) => void;
};

/** A "no" about the moment and not about the work itself, so the work is kept and sent again later. */
const later = (e: Refusal) => e.status === 401 || e.status === 429 || e.code === "SIGN_IN_STEP_REQUIRED" || e.code === "ACCOUNT_ON_HOLD";

/** Work done without a signal. Sent in order, only for the person who did it, and each piece once. */
export class Outbox {
  list: Waiting[] = [];
  private sending = false;
  constructor(private deps: Deps) {}

  load(list: Waiting[]) { this.list = [...list, ...this.list.filter((w) => !list.some((x) => x.id === w.id))]; this.deps.changed(this.list, 0); }
  mine() { return this.list.filter((w) => w.person === this.deps.person()); }
  add(w: Omit<Waiting, "at" | "refused">) { this.set([...this.list, { ...w, at: Date.now(), refused: null }]); }
  again(id: string) { this.set(this.list.map((w) => (w.id === id ? { ...w, refused: null, tries: 0 } : w))); }
  drop(id: string) { this.set(this.list.filter((w) => w.id !== id)); }
  dropAll(person: string) { this.set(this.list.filter((w) => w.person !== person)); }
  private set(list: Waiting[], sent = 0) {
    this.list = list;
    this.deps.save(list.filter((w) => !w.health || this.deps.keepHealth));
    this.deps.changed(list, sent);
  }

  async flush(): Promise<number> {
    if (this.sending) return 0;
    this.sending = true;
    let sent = 0;
    // One system being down does not hold up the other.
    const down = new Set<SystemName>();
    try {
      for (;;) {
        const next = this.mine().find((w) => !w.refused && !down.has(w.system));
        if (!next) break;
        try {
          await this.deps.send(next);
          sent++;
          this.set(this.list.filter((w) => w.id !== next.id), sent);
        } catch (error) {
          const change = (w: Partial<Waiting>) => this.set(this.list.map((x) => (x.id === next.id ? { ...x, ...w } : x)), sent);
          if (error instanceof NoSignal || (error instanceof Refusal && later(error))) { down.add(next.system); continue; }
          if (error instanceof Refusal && error.code === "STEP_UP_REQUIRED") { this.deps.needsStep(); down.add(next.system); continue; }
          // The server said yes in words the app does not know. Sending again could do it twice.
          if (error instanceof Refusal && error.code === "MISMATCH") { change({ refused: "This may have been saved. Check before you do it again." }); continue; }
          if (error instanceof Refusal && error.status >= 500) {
            const tries = (next.tries ?? 0) + 1;
            // About five minutes of trying. Then a person decides, and the rest can go.
            change(tries >= 15 ? { tries, refused: "The server could not save this. Try again, or do it on paper." } : { tries });
            down.add(next.system);
            continue;
          }
          change({ refused: error instanceof Error ? error.message : "It could not be sent." });
        }
      }
    } finally { this.sending = false; }
    return sent;
  }
}
