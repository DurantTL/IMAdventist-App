import { Refusal, type Caller, type Contract, type Handlers } from "@/contract/core";

/** Each finished `rid` with the answer it got. */
export type Done = [key: string, answer: unknown][];

/**
 * Runs a contract on made-up data held in memory. The app uses it in practice mode, and
 * tools/mock-server.ts serves the same thing over HTTP to test the live client.
 */
export class PracticeSystem<C extends Contract, D extends { done: Done }> {
  private listeners = new Set<(db: D) => void>();
  constructor(readonly contract: C, private make: () => D, private handlers: (db: D) => Handlers<C>, public db: D = make()) {}

  reset() { this.db = this.make(); this.changed(); }
  load(db: D) { this.db = db; }
  onChange(f: (db: D) => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  private changed() { for (const f of this.listeners) f(this.db); }

  run(account: string | null, name: keyof C & string, raw: unknown): unknown {
    const op = this.contract[name]!;
    if (!op.open && !account) throw new Refusal("Sign in first.", "SIGN_IN_REQUIRED", 401);
    const parsed = op.input.safeParse(raw ?? {});
    if (!parsed.success) throw new Refusal(parsed.error.issues[0]?.message ?? "Check what you entered.", "INVALID");
    const input = parsed.data as { rid?: string };
    // The same request arriving twice (the answer was lost on the way back) is done once, and gets the first answer again.
    const key = input.rid ? `${account}|${input.rid}` : "";
    const first = key ? this.db.done.find(([k]) => k === key) : undefined;
    if (first) return structuredClone(first[1]);
    const before = op.method === "GET" ? null : JSON.stringify(this.db);
    try {
      // A copy, checked against the contract, exactly as if it had crossed the network.
      const answer = op.output.parse(JSON.parse(JSON.stringify(this.handlers(this.db)[name]!(account, parsed.data as never))));
      if (key) this.db.done = [...this.db.done.slice(-499), [key, answer]];
      if (before !== null) this.changed();
      return structuredClone(answer);
    } catch (error) {
      if (before !== null) this.db = JSON.parse(before) as D;
      throw error;
    }
  }

  /** `confirmed` is whether the second step was done. The practice systems ask for it the way the real ones do. */
  caller(account: () => string | null, wait = 0, confirmed: () => boolean = () => true): Caller<C> {
    return (async (name: keyof C & string, input: unknown) => {
      if (wait) await new Promise((r) => setTimeout(r, wait));
      const op = this.contract[name]!;
      if ((op.health || op.step) && account() && !confirmed()) throw new Refusal("Confirm it’s you first.", "STEP_UP_REQUIRED", 403);
      return this.run(account(), name, input);
    }) as Caller<C>;
  }
}

/** One line under a person's bell. `about` says what it is for, and stays in the system. */
export type Notice = { id: string; to: string; text: string; at: number; read: boolean; link: string; about: string };
/** The newest alerts kept for each person. */
const KEEP = 100;
/**
 * Puts an alert under the bell of each person in `to`, but never of whoever caused it. A second one about the same
 * thing moves the unread one to the top, so ten new messages are one alert.
 */
export function alertTo(list: Notice[], from: string | null, to: string[], text: string, link: string, about = `${link} ${text}`) {
  for (const person of new Set(to)) {
    if (person === from) continue;
    const old = list.findIndex((x) => x.to === person && !x.read && x.about === about);
    if (old >= 0) list.splice(old, 1);
    list.unshift({ id: newId("n"), to: person, text, at: Date.now(), read: false, link, about });
    list.filter((x) => x.to === person).slice(KEEP).forEach((x) => list.splice(list.indexOf(x), 1));
  }
}
/** What an unread alert said is no longer so. */
export const takeBack = (list: Notice[], about: string, person?: string) => { for (const x of list.filter((y) => !y.read && y.about === about && (!person || y.to === person))) list.splice(list.indexOf(x), 1); };

let n = 0;
export const newId = (p: string) => `${p}-${Date.now().toString(36)}-${(++n).toString(36)}`;
export const clock = (d = new Date()) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
export const no = (message: string, code?: string, status?: number): never => { throw new Refusal(message, code, status); };
