import { Refusal } from "@/contract/core";
import type { SystemName } from "@/sign-in/types";
import { NoSignal } from "./http";

export type Waiting = {
  id: string; person: string; system: SystemName; name: string; input: Record<string, unknown>; label: string; at: number;
  /** True for health information, which may only be saved on the device when that has been approved. */
  health: boolean;
  /** What the system said when it turned this down. It stays listed until a person deals with it. */
  refused: string | null;
};
type Deps = {
  send: (w: Waiting) => Promise<unknown>;
  person: () => string | null;
  save: (list: Waiting[]) => void;
  keepHealth: boolean;
  changed: (list: Waiting[], sent: number) => void;
};

/** Work done without a signal. Sent in order, only for the person who did it, and each piece once. */
export class Outbox {
  list: Waiting[] = [];
  private sending = false;
  constructor(private deps: Deps) {}

  load(list: Waiting[]) { this.list = [...list, ...this.list.filter((w) => !list.some((x) => x.id === w.id))]; this.deps.changed(this.list, 0); }
  mine() { return this.list.filter((w) => w.person === this.deps.person()); }
  add(w: Omit<Waiting, "at" | "refused">) { this.set([...this.list, { ...w, at: Date.now(), refused: null }]); }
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
    try {
      for (;;) {
        const next = this.mine().find((w) => !w.refused);
        if (!next) break;
        try {
          await this.deps.send(next);
          sent++;
          this.set(this.list.filter((w) => w.id !== next.id), sent);
        } catch (error) {
          if (error instanceof NoSignal) break;
          // A problem with the server or the sign-in, not with this piece of work: keep it and try later.
          if (error instanceof Refusal && (error.status === 401 || error.status >= 500 || error.status === 429 || error.code === "STEP_UP_REQUIRED")) break;
          const why = error instanceof Error ? error.message : "It could not be sent.";
          this.set(this.list.map((w) => (w.id === next.id ? { ...w, refused: why } : w)), sent);
        }
      }
    } finally { this.sending = false; }
    return sent;
  }
}
