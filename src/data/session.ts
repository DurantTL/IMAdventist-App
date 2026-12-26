import { useSyncExternalStore } from "react";
import { config, type SignInWay } from "@/config";
import { Refusal } from "@/contract/core";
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
  // They may have signed out, or someone else signed in, while this was on its way.
  const now = session.get();
  if (!now || now.personId !== s.personId || now.access !== s.access) return !!now && now.personId === s.personId;
  if (!next) { await setSession({ ...now, ended: true }); return false; }
  forgetSystemTokens();
  await setSession({ ...next, steppedUpAt: Math.max(next.steppedUpAt, now.steppedUpAt) });
  return true;
})().finally(() => { renewing = null; }));

/** The token for one person. Null when they are no longer the one signed in, so work never goes out as someone else. */
export async function systemToken(system: SystemName, person: string | null) {
  const mine = () => { const s = session.get(); return s && s.personId === person && !s.ended ? s : null; };
  const s = mine();
  if (!s) return null;
  if (s.expiresAt < Date.now() + 30_000) await renew();
  const get = async () => { const now = mine(); return now ? driverFor(now.way).systemToken(now, system, false) : null; };
  let token: string | null;
  try { token = await get(); } catch (e) { if (!(e instanceof Refusal && e.status === 401 && await renew())) throw e; token = await get(); }
  return mine() ? token : null;
}
/** Saves a finished second step, unless the person has since changed. */
export async function finishStep(before: Session, next: Session) {
  if (session.get()?.personId !== before.personId || next.personId !== before.personId) return;
  // Each system makes a new token, so it can see the second step in the new sign-in.
  forgetSystemTokens();
  await setSession(next);
}

/**
 * IMAdventist's contract says which pages need the second step (`step`), so the app asks first. Camp decides for
 * itself with `STEP_UP_REQUIRED`. This is the person camp has asked, and it asks them again each time a step runs out.
 */
const campAsked = store<string | null>(null);
export const campAsks = () => { const s = session.get(); return !!s && campAsked.get() === s.personId; };
export function noteCampAsks() { campAsked.set(session.get()?.personId ?? null); }
/** Whether this system's private pages may show right now. */
export const mayShow = (system: SystemName) => steppedUp(session.get()) || (system === "camp" && !!session.get() && !campAsks());
export const watchStep = (w: () => void) => { const a = session.watch(w), b = campAsked.watch(w); return () => { a(); b(); }; };
export const useMayShow = (system: SystemName) => { const see = () => mayShow(system); return useSyncExternalStore(watchStep, see, see); };

/** How long a second step lasts before rosters and health screens ask again. */
export const STEP_MINUTES = 15;
export const steppedUp = (s: Session | null | undefined, now = Date.now()) => !!s && now - s.steppedUpAt < STEP_MINUTES * 60_000;
export function forgetStep() { const s = session.get(); if (s?.steppedUpAt) session.set({ ...s, steppedUpAt: 0 }); }
