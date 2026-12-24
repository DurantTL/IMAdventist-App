import { config } from "@/config";
import { Refusal } from "@/contract/core";
import { postJson, tradeForSystemToken } from "./systems";
import type { Driver, Session } from "./types";

/** Sign-in typed into the app itself: a password, or a code by text or email. See docs/SIGN-IN.md for the requests. */
const at = (path: string) => `${config.issuer.replace(/\/$/, "")}/app/v1${path}`;
type Made = { personId: string; name: string; access: string; refresh: string | null; expiresIn: number; steppedUp: boolean };
const session = (m: Made, way: Session["way"]): Session => ({ personId: m.personId, name: m.name, access: m.access, idToken: null, refresh: m.refresh, expiresAt: Date.now() + m.expiresIn * 1000, way, steppedUpAt: m.steppedUp ? Date.now() : 0 });

export const directDriver: Driver = {
  stepUpKind: "code",
  sendCode: (way, id) => postJson(at("/codes"), { by: way, to: id }),
  async signIn({ way, id, secret, challenge }) {
    return session(await postJson<Made>(at("/sign-in"), way === "password" ? { by: way, email: id, password: secret } : { by: way, challenge, code: secret }), way);
  },
  async renew(s) {
    if (!s.refresh) return null;
    try { return { ...session(await postJson<Made>(at("/renew"), { refresh: s.refresh }), s.way), steppedUpAt: s.steppedUpAt }; } catch (e) {
      if (e instanceof Refusal && e.status < 500 && e.status !== 429) return null;
      throw e;
    }
  },
  async stepUp(s, code) { return session(await postJson<Made>(at("/second-step"), { code }, s.access), s.way); },
  systemToken: tradeForSystemToken,
  async signOut(s) { await postJson(at("/sign-out"), { refresh: s.refresh }, s.access); },
};
