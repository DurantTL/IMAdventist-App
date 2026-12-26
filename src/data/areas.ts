import { useSyncExternalStore } from "react";
import { config, type Area } from "@/config";
import { store } from "./keep";

/** What each area asks IMAdventist for. A part the system has not turned on yet answers `NOT_AVAILABLE`, and the app hides it. */
const asks: Partial<Record<Area, string[]>> = { community: ["feed", "groups"], family: ["family"], club: ["club"], clubs: ["areaClubs"], classes: ["classes"], office: ["desks"] };
const off = store<ReadonlySet<string>>(new Set());
const open = store<ReadonlySet<Area>>(config.areas);
const setOff = (next: ReadonlySet<string>) => { off.set(next); open.set(new Set([...config.areas].filter((a) => !asks[a]?.every((name) => next.has(name))))); };
export function closeOp(name: string) { if (!off.get().has(name) && Object.values(asks).some((l) => l.includes(name))) setOff(new Set([...off.get(), name])); }
/** At each sign-in every part is tried again. */
export function reopenAll() { if (off.get().size) setOff(new Set()); }
/** The areas this release opens, without the ones a system has turned off. */
export const useAreas = () => useSyncExternalStore(open.watch, open.get, open.get);

/** The areas each page group belongs to. It opens when any one of them is open. Home and Me are always open. */
const needs: Record<string, Area[]> = {
  events: ["events"], community: ["community"], family: ["family"], club: ["club"], clubs: ["clubs"], classes: ["classes"], office: ["office"],
  // Camp staff answer families under /camp/messages.
  camp: ["camp", "campStaff"], arrive: ["campStaff"], care: ["campStaff"], campers: ["campStaff"],
};
export const groupOpen = (group: string, areas: ReadonlySet<Area> = open.get()) => !needs[group] || needs[group].some((a) => areas.has(a));
/** For links the systems send. A page on the website (`web:`) does not depend on what this release opens. */
export const linkOpen = (link: string, areas: ReadonlySet<Area> = open.get()) => !link.startsWith("/") || groupOpen(link.split(/[/?#]/)[1] ?? "", areas);
