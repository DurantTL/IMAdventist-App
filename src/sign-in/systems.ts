import { config } from "@/config";
import { Refusal } from "@/contract/core";
import { NoSignal } from "@/data/http";
import type { Session, SystemName } from "./types";

/** Posts JSON to a sign-in address and reads the same error shape the systems use. */
export async function postJson<T>(url: string, body: unknown, token?: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", accept: "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  } catch { throw new NoSignal(); }
  const data = await res.json().catch(() => null) as (T & { error?: { code?: string; message?: string } }) | null;
  if (!res.ok || !data) throw new Refusal(data?.error?.message ?? "Sign-in is not working right now. Try again.", data?.error?.code ?? "SIGN_IN_FAILED", res.status);
  return data;
}

const held = new Map<string, { token: string; expiresAt: number }>();
/** Each system makes its own short session from the sign-in token and keeps its own roles. */
export async function tradeForSystemToken(s: Session, system: SystemName, fresh: boolean) {
  const key = `${system}|${s.access}`;
  const have = held.get(key);
  if (!fresh && have && have.expiresAt > Date.now() + 30_000) return have.token;
  const base = system === "events" ? config.eventsUrl : config.campUrl;
  if (!base) return null;
  const made = await postJson<{ token: string; expiresAt: string }>(`${base.replace(/\/$/, "")}/session`, { idToken: s.idToken }, s.access);
  held.set(key, { token: made.token, expiresAt: Date.parse(made.expiresAt) });
  return made.token;
}
export const forgetSystemTokens = () => held.clear();
