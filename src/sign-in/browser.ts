import * as Auth from "expo-auth-session";
import * as Crypto from "expo-crypto";
import * as WebBrowser from "expo-web-browser";
import { config } from "@/config";
import { Refusal } from "@/contract/core";
import { NoSignal } from "@/data/http";
import { tradeForSystemToken } from "./systems";
import type { Driver, Session } from "./types";

/**
 * The sign-in system's own page, opened in the phone's secure browser (OpenID Connect, authorization
 * code with PKCE). Passwords, passkeys, texted codes and the second step all live on that page, so
 * they can change without a new app.
 */
WebBrowser.maybeCompleteAuthSession();
const redirectUri = () => Auth.makeRedirectUri({ scheme: "imadventist", path: "signed-in" });
const TWO_STEP = "urn:imsda:acr:2step";

function readIdToken(token: string | undefined) {
  if (!token) throw new Refusal("Sign-in did not finish. Try again.");
  const part = token.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/");
  // The token came straight from the sign-in system over HTTPS. The systems verify it; the app only reads the name.
  return JSON.parse(decodeURIComponent(Array.from(atob(part), (c) => `%${c.charCodeAt(0).toString(16).padStart(2, "0")}`).join(""))) as { sub: string; name?: string; nonce?: string; acr?: string; auth_time?: number };
}

async function ask(stepUp: boolean): Promise<Session | null> {
  if (!config.issuer) throw new Refusal("Sign-in is not set up in this copy of the app yet.");
  const discovery = await Auth.fetchDiscoveryAsync(config.issuer);
  const nonce = Crypto.randomUUID();
  const request = new Auth.AuthRequest({
    clientId: config.clientId, redirectUri: redirectUri(), scopes: ["openid", "profile", "email", "offline_access"], usePKCE: true,
    extraParams: { nonce, // Always ask who it is: on a shared tablet the last person may still be signed in on that page.
      ...(stepUp ? { prompt: "consent", max_age: "300", claims: JSON.stringify({ id_token: { acr: { essential: true, value: TWO_STEP } } }) } : { prompt: "login consent" }) },
  });
  const result = await request.promptAsync(discovery);
  if (result.type !== "success") return null;
  const tokens = await Auth.exchangeCodeAsync({ clientId: config.clientId, code: result.params.code!, redirectUri: redirectUri(), extraParams: { code_verifier: request.codeVerifier! } }, discovery);
  const who = readIdToken(tokens.idToken);
  if (who.nonce !== nonce) throw new Refusal("Sign-in did not match. Try again.");
  if (stepUp && who.acr !== TWO_STEP) throw new Refusal("The second step was not finished.");
  return { personId: who.sub, name: who.name ?? "", access: tokens.accessToken, idToken: tokens.idToken!, refresh: tokens.refreshToken ?? null, expiresAt: Date.now() + (tokens.expiresIn ?? 3600) * 1000, way: "browser", steppedUpAt: who.acr === TWO_STEP ? (who.auth_time ?? 0) * 1000 : 0 };
}

export const browserDriver: Driver = {
  stepUpKind: "button",
  signIn: () => ask(false),
  async stepUp(s) {
    const next = await ask(true);
    if (next && next.personId !== s.personId) throw new Refusal("That is a different account. Sign out first to switch.");
    return next;
  },
  async renew(s) {
    if (!s.refresh) return null;
    try {
      const discovery = await Auth.fetchDiscoveryAsync(config.issuer);
      const t = await Auth.refreshAsync({ clientId: config.clientId, refreshToken: s.refresh }, discovery);
      return { ...s, access: t.accessToken, idToken: t.idToken ?? s.idToken, refresh: t.refreshToken ?? s.refresh, expiresAt: Date.now() + (t.expiresIn ?? 3600) * 1000 };
    } catch (e) {
      if (e instanceof Auth.TokenError) return null;
      throw new NoSignal();
    }
  },
  systemToken: tradeForSystemToken,
  async signOut(s) {
    if (!s.refresh) return;
    const discovery = await Auth.fetchDiscoveryAsync(config.issuer);
    if (!discovery.revocationEndpoint) return;
    await Auth.revokeAsync({ clientId: config.clientId, token: s.refresh }, discovery);
  },
};
