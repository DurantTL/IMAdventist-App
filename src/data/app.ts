import NetInfo from "@react-native-community/netinfo";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { type InfiniteData, QueryClient, useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { config } from "@/config";
import { campContract, type CampContract } from "@/contract/camp";
import { Refusal, staysOff, type Caller, type Contract, type In, type Out } from "@/contract/core";
import { eventsContract, type EventsContract } from "@/contract/events";
import { practiceCamp, type CampDb } from "@/practice/camp";
import { practiceEvents, type EventsDb } from "@/practice/events";
import type { SystemName } from "@/sign-in/types";
import { closeOp, reopenAll } from "./areas";
import { deskFits, deskOver, leftOut, trimDesk, type DeskData, type DeskList } from "./desk-list";
import { httpCaller, NoSignal } from "./http";
import { keep, sealed, store } from "./keep";
import { Outbox, type Waiting } from "./outbox";
import { campAsks, driverFor, forgetStep, noteCampAsks, openSaved, renew, session, setSession, steppedUp, systemToken, watchStep } from "./session";

/* ---------- the two systems: practice data or the real ones ---------- */
type Contracts = { events: EventsContract; camp: CampContract };
const contracts: Contracts = { events: eventsContract, camp: campContract };
const practice = config.practice ? { events: practiceEvents(), camp: practiceCamp() } : null;

/** Practice mode can pretend there is no signal. */
export const noSignal = store(false);
export const useNoSignal = () => useSyncExternalStore(noSignal.watch, noSignal.get, noSignal.get);

const live = <C extends Contract>(contract: C, system: SystemName, baseUrl: string, person: string | null): Caller<C> => httpCaller(contract, {
  baseUrl, token: () => systemToken(system, person), renew,
});
const who = () => session.get()?.personId ?? null;
const hasStep = () => !!session.get()?.steppedUpAt;
const stepNow = () => steppedUp(session.get());
const callersFor = (person: string | null): { [S in SystemName]: Caller<Contracts[S]> } => (practice
  ? { events: practice.events.caller(() => person, 120, stepNow), camp: practice.camp.caller(() => person, 120, stepNow) }
  : { events: live(eventsContract, "events", config.eventsUrl, person), camp: live(campContract, "camp", config.campUrl, person) });

/** A system that asked the app to slow down is left alone until then. */
const resting = new Map<SystemName, { until: number; no: Refusal }>();

export async function call<S extends SystemName, K extends keyof Contracts[S] & string>(system: S, name: K, input: In<Contracts[S], K>, person: string | null = who()): Promise<Out<Contracts[S], K>> {
  if (practice && noSignal.get()) throw new NoSignal();
  const rest = resting.get(system);
  if (rest && rest.until > Date.now()) throw rest.no;
  const asked = Date.now();
  try { return await callersFor(person)[system](name, input); } catch (e) {
    if (e instanceof Refusal) heard(system, name, e, asked);
    throw e;
  }
}
/** What a "no" means for the rest of the app. The person sees the message itself. */
function heard(system: SystemName, name: string, e: Refusal, asked: number) {
  if (e.retryAfter) resting.set(system, { until: Date.now() + e.retryAfter * 1000, no: e });
  if (e.code === "STEP_UP_REQUIRED") {
    if (system === "camp") noteCampAsks();
    // An answer to something asked before the step was done says nothing about the new one.
    if (asked >= (session.get()?.steppedUpAt ?? 0)) forgetStep();
  }
  // The club view ended on the system's side. Asking again closes the club pages.
  if (e.code === "CLUB_VIEW_REQUIRED") void queries.invalidateQueries({ predicate: (q) => q.queryKey[2] === "clubView" });
  if (e.code === "NOT_AVAILABLE" && system === "events") closeOp(name);
}
const opOf = (system: SystemName, name: string) => (contracts[system] as Contract)[name]!;

/* ---------- short messages on the screen ---------- */
export type Toast = { text: string; bad: boolean; key: number };
export const toast = store<Toast | null>(null);
export const say = (text: string, bad = false) => toast.set({ text, bad, key: Date.now() });
export const explain = (e: unknown) => (e instanceof Error && (e instanceof Refusal || e instanceof NoSignal) ? e.message : "Something went wrong. Try again.");

/* ---------- reading ---------- */
export const queries = new QueryClient({
  defaultOptions: {
    queries: { networkMode: "always", staleTime: 15_000, gcTime: 7 * 86_400_000, retry: (n, e) => e instanceof NoSignal && !config.practice && n < 1 },
    mutations: { networkMode: "always" },
  },
});
export const persister = createAsyncStoragePersister({ storage: sealed, key: "saved-screens" });
/** Health information, rosters and messages with camp are never written to the saved copy, in practice or for real. */
export const maySave = (key: readonly unknown[]) => { const [, system, name, input] = key as [string, SystemName, string, unknown]; const op = opOf(system, name); return !op.step && !staysOff(op, input); };

export function useRead<S extends SystemName, K extends keyof Contracts[S] & string>(system: S, name: K, input: In<Contracts[S], K>, options: { enabled?: boolean; every?: number } = {}) {
  const person = useSyncExternalStore(session.watch, who, who);
  const op = opOf(system, name);
  // Asking for a roster before the second step only brings back a "no", so it waits. Camp says for itself whether it needs one.
  const ready = () => hasStep() || !(op.step || (op.health && (system !== "camp" || campAsks())));
  const mayAsk = useSyncExternalStore(watchStep, ready, ready);
  return useQuery({
    queryKey: [person ?? "visitor", system, name, input] as const,
    queryFn: () => call(system, name, input, person),
    enabled: (options.enabled ?? true) && (!!person || !!op.open) && mayAsk,
    refetchInterval: options.every,
    // Leaving a health screen, or messages with camp, drops what it showed.
    ...(staysOff(op, input) ? { gcTime: 60_000 } : {}),
  });
}

type Page = Out<EventsContract, "conversation">;
/** One list, oldest first, from pages that arrive newest first. */
export const joinPages = (pages: Page[]) => [...new Map([...pages].reverse().flatMap((p) => p.messages).map((m) => [m.id, m])).values()];

/** A group chat: the newest messages, kept fresh, and older ones a page at a time. */
export function useChat(groupId: string) {
  const person = useSyncExternalStore(session.watch, who, who);
  const queryKey = useMemo(() => [person ?? "visitor", "events", "conversation", { groupId }, "pages"] as const, [person, groupId]);
  const chat = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => call("events", "conversation", { groupId, ...(pageParam ? { before: pageParam } : {}) }, person),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.olderThan,
    enabled: !!person,
    // Every open page is read again each time, so a long look back asks less often.
    refetchInterval: (q) => 6_000 * Math.min(q.state.data?.pages.length ?? 1, 5),
  });
  // Leaving the chat lets go of the older pages, so it opens on the newest again.
  useEffect(() => () => {
    void queries.cancelQueries({ queryKey }).then(() => queries.setQueryData<InfiniteData<Page, string | null>>(queryKey, (d) => d && { pages: d.pages.slice(0, 1), pageParams: d.pageParams.slice(0, 1) }));
  }, [queryKey]);
  const pages = chat.data?.pages;
  // Tells the system how far this person has read, again on the next look if it did not get through.
  const last = pages?.[0]?.messages.at(-1)?.id, told = useRef<string>(undefined), { dataUpdatedAt } = chat;
  useEffect(() => {
    if (!last || told.current === last) return;
    call("events", "readGroup", { groupId, messageId: last }, person).then(() => { told.current = last; for (const list of ["groups", "notices"]) void queries.invalidateQueries({ queryKey: [person, "events", list] }); }, () => {});
  }, [last, dataUpdatedAt, groupId, person]);
  return { chat, newest: pages?.[0], messages: useMemo(() => joinPages(pages ?? []), [pages]) };
}

/** Takes club records and member names out of memory when a club view ends. */
export const dropClubs = () => queries.removeQueries({ predicate: (q) => q.queryKey[2] === "areaClubs" || q.queryKey[2] === "areaClub" });

/* ---------- the check-in list of one event ---------- */
const DESK = "desk-list";
const isDesk = (key: readonly unknown[]) => key[1] === "events" && key[2] === "desk";
let keptDesk: DeskList | null = null;
async function dropDesk() { keptDesk = null; await sealed.removeItem(DESK); }
queries.getQueryCache().subscribe((e) => {
  if (e.type !== "updated" || !isDesk(e.query.queryKey)) return;
  const [person] = e.query.queryKey as [string], data = e.query.state.data as DeskData | undefined;
  if (e.action.type === "success" && data && person === who() && !deskOver(data)) {
    keptDesk = { person, data: trimDesk(data) };
    void sealed.setItem(DESK, JSON.stringify(keptDesk)).catch(() => {});
  }
  // This person may no longer see the list, so the names leave the phone.
  if (e.action.type === "error" && data && e.action.error instanceof Refusal && ["NOT_ALLOWED", "NOT_FOUND", "NO_ACCOUNT"].includes(e.action.error.code)) {
    if (keptDesk?.data.event.id === data.event.id) void dropDesk();
    void queries.resetQueries({ queryKey: e.query.queryKey });
  }
});
/** Opens the kept list after a restart. It counts as old, so a fresh one is asked for right away. */
export async function openDesk() {
  const text = await sealed.getItem(DESK);
  if (!text) return;
  const saved = JSON.parse(text) as DeskList;
  if (!deskFits(saved, who())) return dropDesk();
  keptDesk = saved;
  const put = (name: string, input: object, data: unknown) => { const key = [saved.person, "events", name, input]; if (queries.getQueryData(key) === undefined) queries.setQueryData(key, data, { updatedAt: 1 }); };
  put("desk", { eventId: saved.data.event.id }, saved.data);
  put("desks", {}, { events: [saved.data.event] });
}
function dropOldDesk() {
  if (!keptDesk || !deskOver(keptDesk.data)) return;
  const eventId = keptDesk.data.event.id;
  void dropDesk();
  queries.removeQueries({ predicate: (q) => isDesk(q.queryKey) && (q.queryKey[3] as { eventId?: string }).eventId === eventId });
}

/* ---------- doing ---------- */
export const outbox = new Outbox({
  person: who, keepHealth: config.keepHealthOnDevice,
  save: (list) => { void sealed.setItem("waiting", JSON.stringify(list)).catch(() => say("This device could not save your work. Keep the app open until it sends.", true)); },
  send: async (w) => {
    const answer = await call(w.system, w.name as never, w.input as never, w.person);
    if (w.name !== "deskCheckIn") return;
    // Sent late, so nobody is looking at the answer. Anyone left out stays on the list until a person deals with it.
    const left = leftOut(answer);
    if (left) { void queries.invalidateQueries(); throw new Refusal(left, "LEFT_OUT", 409); }
  },
  needsStep: () => { forgetStep(); stepWanted.set(true); },
  changed: (list, sent) => { waiting.set(list); if (sent) void queries.invalidateQueries(); },
});
const waiting = store<Waiting[]>([]);
/** True when saved work can't go out until the person does the second step again. */
export const stepWanted = store(false);
export const useStepWanted = () => useSyncExternalStore(stepWanted.watch, stepWanted.get, stepWanted.get);
/** With a name: work of that kind still on its way. Without one: everything, with what was refused. */
export function useWaiting(name?: string) {
  const all = useSyncExternalStore(waiting.watch, waiting.get, waiting.get);
  const person = useSyncExternalStore(session.watch, who, who);
  return all.filter((w) => w.person === person && (!name || (w.name === name && !w.refused)));
}
export const newRid = () => Crypto.randomUUID();

/**
 * Runs one thing a person asked for. Work that may wait goes to the outbox when there is no signal,
 * and `null` comes back so the screen can say it is waiting rather than done.
 */
export function useDo<S extends SystemName, K extends keyof Contracts[S] & string>(system: S, name: K, options: { label?: string | ((input: In<Contracts[S], K>) => string); done?: string | null } = {}) {
  const op = opOf(system, name);
  const m = useMutation({
    mutationFn: async (input: In<Contracts[S], K>): Promise<Out<Contracts[S], K> | null> => {
      // Whoever pressed the button, even if someone else signs in before this finishes.
      const person = who();
      const wait = () => {
        outbox.add({ id: (input as { rid: string }).rid, person: person!, system, name, input: input as Record<string, unknown>, label: (typeof options.label === "function" ? options.label(input) : options.label) ?? "Your change", health: staysOff(op, input) });
        return null;
      };
      // Earlier work goes first, so nothing arrives out of order.
      const earlier = () => outbox.mine().some((w) => !w.refused && w.system === system);
      if (op.offline && earlier()) { await outbox.flush(); if (earlier()) return wait(); }
      try { return await call(system, name, input, person); } catch (e) {
        if (e instanceof NoSignal && op.offline) return wait();
        // Kept, and sent by itself once they have confirmed it's them.
        if (e instanceof Refusal && e.code === "STEP_UP_REQUIRED" && op.offline) { stepWanted.set(true); return wait(); }
        throw e;
      }
    },
    onSuccess: (answer, input) => {
      if (answer === null) say(staysOff(op, input) && !config.keepHealthOnDevice ? "Not sent yet. Keep the app open until it sends." : "No signal. Saved here and will send by itself.");
      else if (options.done) say(options.done);
      // Not waited for: the job is done, and the screens catch up by themselves.
      void queries.invalidateQueries();
    },
    onError: (e) => {
      say(explain(e), true);
      // Something changed since this screen was read. Show what is there now.
      if (e instanceof Refusal && e.code === "CONFLICT") void queries.invalidateQueries();
    },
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
    if (e?.v === 8) practice.events.load(e.db);
    // Practice camp is always on arrival day, so yesterday's copy is dropped.
    if (c?.v === 4 && c.day === new Date().toDateString()) practice.camp.load(c.db);
    practice.events.onChange((db) => { void keep.write("practice-events", { v: 8, db }); });
    practice.camp.onChange((db) => { void keep.write("practice-camp", { v: 4, day: new Date().toDateString(), db }); });
  }
  outbox.load(JSON.parse(await sealed.getItem("waiting") ?? "[]") as Waiting[]);
  await openSaved();
  await openDesk().catch(dropDesk);
  const again = () => { void outbox.flush().then((n) => { if (n) say(n === 1 ? "1 saved change was sent." : `${n} saved changes were sent.`); }); };
  NetInfo.addEventListener((s) => { if (s.isConnected) again(); });
  noSignal.watch(() => { if (!noSignal.get()) again(); });
  session.watch(() => { if (steppedUp(session.get())) stepWanted.set(false); again(); });
  setInterval(() => { dropOldDesk(); if (AppState.currentState === "active" && outbox.mine().some((w) => !w.refused)) again(); }, 20_000);
  let leftAt = 0;
  AppState.addEventListener("change", (state) => {
    if (state === "active") { if (leftAt && Date.now() - leftAt > 120_000) forgetStep(); dropOldDesk(); void queries.invalidateQueries(); again(); } else if (state === "background") leftAt = Date.now();
  });
}

async function stopAlerts() {
  const device = await keep.read<{ platform: "ios" | "android"; build: "test" | "store"; token: string }>("alert-device");
  if (!device) return;
  // The system also stops when the sign-in is gone.
  await Promise.allSettled([call("events", "saveDevice", { ...device, on: false }), call("camp", "saveDevice", { ...device, on: false })]);
  await keep.drop("alert-device");
}

/** A running club view ends at sign-out. The system also ends it by itself. */
async function stopClubView(person: string) {
  const view = queries.getQueryData<{ until: string | null }>([person, "events", "clubView", {}]);
  if (view?.until) try { await call("events", "stopClubView", {}); } catch { /* It runs out by itself. */ }
}

/** Clears this person's saved screens from the device. Unsent work is dropped only after they were warned. */
export async function signOut() {
  const s = session.get();
  if (!s) return;
  // Alerts for this person must stop reaching a device someone else may pick up.
  await Promise.race([Promise.all([stopAlerts(), stopClubView(s.personId)]), new Promise((r) => setTimeout(r, 3000))]);
  outbox.dropAll(s.personId);
  await dropDesk();
  reopenAll();
  await setSession(null);
  // Everything of theirs goes. The visitor's own screens may already be loading, and clearing those would leave them loading for good.
  queries.removeQueries({ predicate: (q) => q.queryKey[0] !== "visitor" });
  queries.getMutationCache().clear();
  await persister.removeClient();
  try { await driverFor(s.way).signOut(s); } catch { /* Signed out on this device either way. */ }
}
export async function signedIn(next: NonNullable<ReturnType<typeof session.get>>) { queries.removeQueries(); reopenAll(); if (keptDesk?.person !== next.personId) await dropDesk(); await setSession(next); }
export function resetPractice() { practice?.events.reset(); practice?.camp.reset(); void queries.invalidateQueries(); }
