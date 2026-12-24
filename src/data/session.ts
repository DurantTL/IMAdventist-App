import { useSyncExternalStore } from "react";
import { config, type SignInWay } from "@/config";
import { browserDriver } from "@/sign-in/browser";
import { directDriver } from "@/sign-in/direct";
import { practiceDriver } from "@/sign-in/practice";
import { forgetSystemTokens } from "@/sign-in/systems";
import type { Driver, Session, SystemName } from "@/sign-in/types";
import { store, vault } from "./keep";

export const driverFor = (way: SignInWay): Driver => (way === "practice" ? practiceDriver : way === "browser" ? browserDriver : directDriver);

const KEY = "session";
/** `undefined` while the saved sign-in is being read. */
export const session = store<Session | null | undefined>(undefined);
export const useSession = () => useSyncExternalStore(session.watch, session.get, session.get);

export async function openSaved() {
  const saved = await vault.read<Session>(KEY);
  // A practice sign-in never opens a live app, or the other way round.
  const fits = saved && (saved.way === "practice") === config.practice;
  // The second step is asked for again each time the app starts.
  session.set(fits ? { ...saved, steppedUpAt: 0 } : null);
}
export async function setSession(next: Session | null) {
  session.set(next);
  if (next) await vault.write(KEY, next); else { forgetSystemTokens(); await vault.drop(KEY); }
}

let renewing: Promise<boolean> | null = null;
export const renew = () => (renewing ??= (async () => {
  const s = session.get();
  if (!s) return false;
  const next = await driverFor(s.way).renew(s);
  if (next) { forgetSystemTokens(); await setSession(next); return true; }
  return false;
})().finally(() => { renewing = null; }));

export async function systemToken(system: SystemName) {
  const s = session.get();
  if (!s) return null;
  if (s.expiresAt < Date.now() + 30_000) await renew();
  const now = session.get();
  return now ? driverFor(now.way).systemToken(now, system, false) : null;
}

/** How long a second step lasts before rosters and health screens ask again. */
export const STEP_MINUTES = 15;
export const steppedUp = (s: Session | null | undefined, now = Date.now()) => !!s && now - s.steppedUpAt < STEP_MINUTES * 60_000;
export function forgetStep() { const s = session.get(); if (s?.steppedUpAt) session.set({ ...s, steppedUpAt: 0 }); }
