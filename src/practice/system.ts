import { Refusal, type Caller, type Contract, type Handlers } from "@/contract/core";

/**
 * Runs a contract on made-up data held in memory. The app uses it in practice mode, and
 * tools/mock-server.ts serves the same thing over HTTP to test the live client.
 */
export class PracticeSystem<C extends Contract, D extends { done: string[] }> {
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
    // The same request arriving twice (the answer was lost on the way back) is done once.
    const key = input.rid ? `${account}|${input.rid}` : "";
    if (key && op.offline && this.db.done.includes(key)) return op.output.safeParse({ ok: true }).success ? { ok: true } : { names: [], already: true };
    const before = op.method === "GET" ? null : JSON.stringify(this.db);
    try {
      const answer = this.handlers(this.db)[name]!(account, parsed.data as never);
      if (key) this.db.done = [...this.db.done.slice(-499), key];
      if (before !== null) this.changed();
      // A copy, checked against the contract, exactly as if it had crossed the network.
      return op.output.parse(JSON.parse(JSON.stringify(answer)));
    } catch (error) {
      if (before !== null) this.db = JSON.parse(before) as D;
      throw error;
    }
  }

  caller(account: () => string | null, wait = 0): Caller<C> {
    return (async (name: keyof C & string, input: unknown) => {
      if (wait) await new Promise((r) => setTimeout(r, wait));
      return this.run(account(), name, input);
    }) as Caller<C>;
  }
}

let n = 0;
export const newId = (p: string) => `${p}-${Date.now().toString(36)}-${(++n).toString(36)}`;
export const clock = (d = new Date()) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
export const no = (message: string, code?: string, status?: number): never => { throw new Refusal(message, code, status); };
