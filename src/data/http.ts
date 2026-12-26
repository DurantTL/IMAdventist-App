import { Refusal, type Caller, type Contract } from "@/contract/core";

export type HttpOptions = {
  baseUrl: string;
  token: () => Promise<string | null>;
  /** Called once when a system says the sign-in has ended. True means there is a fresh token to try. */
  renew: () => Promise<boolean>;
  fetcher?: typeof fetch;
  timeout?: number;
};

/** No answer at all, as opposed to a system saying no. Only these are worth sending again later. */
export class NoSignal extends Error {
  constructor() { super("Could not reach the server. Check your signal and try again."); this.name = "NoSignal"; }
}

/** `Retry-After` is a number of seconds or a date. No more than an hour, whatever it says. */
export function waitFor(header: string | null, now = Date.now()) {
  if (!header) return 0;
  const seconds = /^\d+$/.test(header.trim()) ? Number(header) : (Date.parse(header) - now) / 1000;
  return seconds > 0 ? Math.min(Math.ceil(seconds), 3600) : 0;
}

export function request(baseUrl: string, op: Contract[string], raw: unknown) {
  const input = { ...(op.input.parse(raw ?? {}) as Record<string, unknown>) };
  const path = op.path.replace(/:(\w+)/g, (_, key: string) => {
    const value = String(input[key]);
    delete input[key];
    return encodeURIComponent(value);
  });
  let url = baseUrl.replace(/\/$/, "") + path;
  if (op.method === "GET") {
    const query = Object.entries(input).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join("&");
    return { url: query ? `${url}?${query}` : url, body: undefined };
  }
  return { url, body: JSON.stringify(input) };
}

export function httpCaller<C extends Contract>(contract: C, o: HttpOptions): Caller<C> {
  const send = o.fetcher ?? fetch;
  return (async (name: keyof C & string, raw: unknown) => {
    const op = contract[name]!;
    const { url, body } = request(o.baseUrl, op, raw);
    const once = async () => {
      const token = await o.token().catch((e: unknown) => {
        // Someone with no account in this system can still read what anyone can read.
        if (op.open && e instanceof Refusal && e.status < 500 && e.status !== 429) return null;
        throw e;
      });
      if (!token && !op.open) throw new Refusal("Sign in first.", "SIGN_IN_REQUIRED", 401);
      const stop = new AbortController();
      const timer = setTimeout(() => stop.abort(), o.timeout ?? 15_000);
      try {
        return await send(url, { method: op.method, body, signal: stop.signal, headers: { accept: "application/json", ...(body ? { "content-type": "application/json" } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) } });
      } catch { throw new NoSignal(); } finally { clearTimeout(timer); }
    };
    let res = await once();
    if (res.status === 401 && !op.open && await o.renew()) res = await once();
    // A gateway answering for a server that is down is the same as no signal: safe to retry, thanks to `rid`.
    if (res.status === 502 || res.status === 503 || res.status === 504) throw new NoSignal();
    const data = await res.json().catch(() => null) as { error?: { code?: string; message?: string } } | null;
    if (!res.ok) throw new Refusal(data?.error?.message ?? (res.status === 429 ? "That was a lot at once. Wait a moment and try again." : "Something went wrong. Try again."), data?.error?.code ?? (res.status === 429 ? "RATE_LIMITED" : "SERVER_ERROR"), res.status, waitFor(res.headers.get("retry-after")));
    const answer = op.output.safeParse(data);
    if (!answer.success) throw new Refusal("The app and the server don’t match. Update the app and try again.", "MISMATCH", 500);
    return answer.data;
  }) as Caller<C>;
}
