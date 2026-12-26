import { z } from "zod";

/**
 * One line per thing the app asks a system for. The same table makes the live client, the practice
 * data, the mock server and docs/API-CONTRACT.md, so they cannot drift apart.
 */
export type Op<I extends z.ZodType = z.ZodType, O extends z.ZodType = z.ZodType> = {
  method: "GET" | "POST" | "PUT" | "DELETE";
  /** `:name` parts are filled from the input. What is left goes in the query (GET) or the JSON body. */
  path: string;
  input: I;
  output: O;
  note: string;
  /** Health information: never kept in the saved cache. The system decides when to ask for a second step. */
  health?: true;
  /** Needs a recent second step and is never kept in the saved cache, like health information. */
  step?: true;
  /** Never kept in the saved cache, but no second step. With values: only for an input that holds all of them. */
  unsaved?: true | Record<string, string>;
  /** May wait on the device without a signal. Its input has a `rid`; the system does each rid once. */
  offline?: true;
  /** Kept on the phone for one event only, so it works with no signal. `src/data/desk-list.ts` says what is kept and when it goes. */
  oneEvent?: true;
  /** Works without signing in. */
  open?: true;
};

export type Contract = Record<string, Op>;
export type In<C extends Contract, K extends keyof C> = z.input<C[K]["input"]>;
export type Out<C extends Contract, K extends keyof C> = z.output<C[K]["output"]>;

/** True for what may not be written to the device, such as health information. */
export const staysOff = (o: Op, input: unknown) => !!o.health || o.unsaved === true || (!!o.unsaved && Object.entries(o.unsaved).every(([k, v]) => (input as Record<string, unknown>)[k] === v));

export const op = <I extends z.ZodType, O extends z.ZodType>(o: Op<I, O>) => o;

/**
 * One word from a list a system may add to later. A word this app does not know yet is read as `other`, so an
 * old app keeps working. Camp health screens do not use it: they stop and ask for an update instead of guessing.
 */
export const known = <const T extends readonly [string, ...string[]]>(words: T, other: NoInfer<T[number]>) => z.enum(words).catch(other as never);
/** A list where entries of a kind this app does not know yet are left out. */
export const knownList = <T extends z.ZodType>(item: T, isKnown: (entry: never) => boolean) => z.preprocess((v) => (Array.isArray(v) ? v.filter((x) => isKnown(x as never)) : v), z.array(item));

/** A plain-language "no" from a system. The message is shown to the person as it is. */
export class Refusal extends Error {
  constructor(message: string, readonly code = "REFUSED", readonly status = 400, /** Seconds to wait before asking again. */ readonly retryAfter = 0) {
    super(message);
    this.name = "Refusal";
  }
}

export type Caller<C extends Contract> = <K extends keyof C & string>(name: K, input: In<C, K>) => Promise<Out<C, K>>;

export type Handlers<C extends Contract> = {
  [K in keyof C]: (account: string | null, input: z.output<C[K]["input"]>) => Out<C, K>;
};
