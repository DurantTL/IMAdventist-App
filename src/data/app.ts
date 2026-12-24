import NetInfo from "@react-native-community/netinfo";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { MutationCache, QueryCache, QueryClient, useMutation, useQuery } from "@tanstack/react-query";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import { useCallback, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { config } from "@/config";
import { campContract, type CampContract } from "@/contract/camp";
import { Refusal, type Caller, type Contract, type In, type Out } from "@/contract/core";
import { eventsContract, type EventsContract } from "@/contract/events";
import { practiceCamp, type CampDb } from "@/practice/camp";
import { practiceEvents, type EventsDb } from "@/practice/events";
import type { SystemName } from "@/sign-in/types";
import { httpCaller, NoSignal } from "./http";
import { keep, store } from "./keep";
import { Outbox, type Waiting } from "./outbox";
import { forgetStep, openSaved, renew, session, setSession, driverFor, systemToken } from "./session";

/* ---------- the two systems: practice data or the real ones ---------- */
type Contracts = { events: EventsContract; camp: CampContract };
const contracts: Contracts = { events: eventsContract, camp: campContract };
const practice = config.practice ? { events: practiceEvents(), camp: practiceCamp() } : null;

/** Practice mode can pretend there is no signal. */
export const noSignal = store(false);
export const useNoSignal = () => useSyncExternalStore(noSignal.watch, noSignal.get, noSignal.get);

const live = <C extends Contract>(contract: C, system: SystemName, baseUrl: string): Caller<C> => httpCaller(contract, {
  baseUrl, token: () => systemToken(system), renew,
});
const who = () => session.get()?.personId ?? null;
const callers: { [S in SystemName]: Caller<Contracts[S]> } = practice
  ? { events: practice.events.caller(who, 120), camp: practice.camp.caller(who, 120) }
  : { events: live(eventsContract, "events", config.eventsUrl), camp: live(campContract, "camp", config.campUrl) };

export function call<S extends SystemName, K extends keyof Contracts[S] & string>(system: S, name: K, input: In<Contracts[S], K>): Promise<Out<Contracts[S], K>> {
  if (practice && noSignal.get()) return Promise.reject(new NoSignal());
  return callers[system](name, input);
}
const opOf = (system: SystemName, name: string) => (contracts[system] as Contract)[name]!;

/* ---------- short messages on the screen ---------- */
export type Toast = { text: string; bad: boolean; key: number };
export const toast = store<Toast | null>(null);
export const say = (text: string, bad = false) => toast.set({ text, bad, key: Date.now() });
export const explain = (e: unknown) => (e instanceof Error && (e instanceof Refusal || e instanceof NoSignal) ? e.message : "Something went wrong. Try again.");
const noticeStep = (e: unknown) => { if (e instanceof Refusal && e.code === "STEP_UP_REQUIRED") forgetStep(); };

/* ---------- reading ---------- */
export const queries = new QueryClient({
  queryCache: new QueryCache({ onError: noticeStep }),
  mutationCache: new MutationCache({ onError: noticeStep }),
  defaultOptions: {
    queries: { networkMode: "always", staleTime: 15_000, gcTime: 7 * 86_400_000, retry: (n, e) => e instanceof NoSignal && !config.practice && n < 1 },
    mutations: { networkMode: "always" },
  },
});
export const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: "saved-screens" });
/** Health information and club rosters are never written to the saved copy, in practice or for real. */
export const maySave = (key: readonly unknown[]) => { const [, system, name] = key as [string, SystemName, string]; const op = opOf(system, name); return !op.health && !op.step; };

export function useRead<S extends SystemName, K extends keyof Contracts[S] & string>(system: S, name: K, input: In<Contracts[S], K>, options: { enabled?: boolean; every?: number } = {}) {
  const person = useSyncExternalStore(session.watch, who, who);
  return useQuery({
    queryKey: [person ?? "visitor", system, name, input] as const,
    queryFn: () => call(system, name, input),
    enabled: (options.enabled ?? true) && (!!person || !!opOf(system, name).open),
    refetchInterval: options.every,
    // Leaving a health screen drops what it showed.
    ...(opOf(system, name).health ? { gcTime: 60_000 } : {}),
  });
}

/* ---------- doing ---------- */
export const outbox = new Outbox({
  person: who, keepHealth: config.keepHealthOnDevice,
  save: (list) => { void keep.write("waiting", list); },
  send: (w) => call(w.system, w.name as never, w.input as never),
  changed: (list, sent) => { waiting.set(list); if (sent) void queries.invalidateQueries(); },
});
const waiting = store<Waiting[]>([]);
export function useWaiting(name?: string) {
  const all = useSyncExternalStore(waiting.watch, waiting.get, waiting.get);
  const person = useSyncExternalStore(session.watch, who, who);
  return all.filter((w) => w.person === person && (!name || w.name === name));
}
export const newRid = () => Crypto.randomUUID();

/**
 * Runs one thing a person asked for. Work that may wait goes to the outbox when there is no signal,
 * and `null` comes back so the screen can say it is waiting rather than done.
 */
export function useDo<S extends SystemName, K extends keyof Contracts[S] & string>(system: S, name: K, options: { label?: string; done?: string | null } = {}) {
  const op = opOf(system, name);
  const m = useMutation({
    mutationFn: async (input: In<Contracts[S], K>): Promise<Out<Contracts[S], K> | null> => {
      const wait = () => {
        outbox.add({ id: (input as { rid: string }).rid, person: who()!, system, name, input: input as Record<string, unknown>, label: options.label ?? "Your change", health: !!op.health });
        return null;
      };
      // Earlier work goes first, so nothing arrives out of order.
      if (op.offline && outbox.mine().some((w) => !w.refused)) { await outbox.flush(); if (outbox.mine().some((w) => !w.refused)) return wait(); }
      try { return await call(system, name, input); } catch (e) {
        if (e instanceof NoSignal && op.offline) return wait();
        throw e;
      }
    },
    onSuccess: (answer) => {
      if (answer === null) say("No signal. Saved here and will send by itself.");
      else if (options.done) say(options.done);
      // Not waited for: the job is done, and the screens catch up by themselves.
      void queries.invalidateQueries();
    },
    onError: (e) => say(explain(e), true),
  });
  const { mutateAsync } = m;
  /** Resolves to true when it was done or is safely waiting. The reason for a "no" is already on screen. */
  const run = useCallback(async (input: In<Contracts[S], K>) => { try { await mutateAsync(input); return true; } catch { return false; } }, [mutateAsync]);
  return { run, busy: m.isPending, ask: mutateAsync };
}

/* ---------- starting and signing out ---------- */
export async function start() {
  if (practice) {
    const [e, c] = await Promise.all([keep.read<{ v: number; db: EventsDb }>("practice-events"), keep.read<{ v: number; day: string; db: CampDb }>("practice-camp")]);
    if (e?.v === 1) practice.events.load(e.db);
    // Practice camp is always on arrival day, so yesterday's copy is dropped.
    if (c?.v === 1 && c.day === new Date().toDateString()) practice.camp.load(c.db);
    practice.events.onChange((db) => { void keep.write("practice-events", { v: 1, db }); });
    practice.camp.onChange((db) => { void keep.write("practice-camp", { v: 1, day: new Date().toDateString(), db }); });
  }
  outbox.load((await keep.read<Waiting[]>("waiting")) ?? []);
  await openSaved();
  const again = () => { void outbox.flush().then((n) => { if (n) say(n === 1 ? "1 saved change was sent." : `${n} saved changes were sent.`); }); };
  NetInfo.addEventListener((s) => { if (s.isConnected) again(); });
  noSignal.watch(() => { if (!noSignal.get()) again(); });
  session.watch(again);
  setInterval(() => { if (AppState.currentState === "active" && outbox.mine().some((w) => !w.refused)) again(); }, 20_000);
  let leftAt = 0;
  AppState.addEventListener("change", (state) => {
    if (state === "active") { if (leftAt && Date.now() - leftAt > 120_000) forgetStep(); void queries.invalidateQueries(); again(); } else if (state === "background") leftAt = Date.now();
  });
}

/** Clears this person's saved screens from the device. Unsent work is dropped only after they were warned. */
export async function signOut() {
  const s = session.get();
  if (!s) return;
  outbox.dropAll(s.personId);
  await setSession(null);
  queries.clear();
  await persister.removeClient();
  try { await driverFor(s.way).signOut(s); } catch { /* Signed out on this device either way. */ }
}
export async function signedIn(next: NonNullable<ReturnType<typeof session.get>>) { queries.removeQueries(); await setSession(next); }
export function resetPractice() { practice?.events.reset(); practice?.camp.reset(); void queries.invalidateQueries(); }
