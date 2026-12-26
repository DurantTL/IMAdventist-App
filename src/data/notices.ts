import { useDo, useRead } from "./app";
import { useAreas } from "./areas";
import { usePerson } from "./person";

/** One bell for both systems. Each keeps its own list, and only the phone puts them side by side. */
export function useNotices() {
  const p = usePerson();
  const camp = useAreas().has("camp") && (p.campFamily || !!p.campRole);
  const events = useRead("events", "notices", {}, { every: 60_000 }), fromCamp = useRead("camp", "notices", {}, { every: 60_000, enabled: camp });
  const readEvents = useDo("events", "readNotices"), readCamp = useDo("camp", "readNotices");
  const notices = [
    ...(events.data?.notices ?? []).map((n) => ({ ...n, system: "events" as const })),
    ...(camp ? fromCamp.data?.notices ?? [] : []).map((n) => ({ ...n, system: "camp" as const })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const unread = notices.filter((n) => !n.read);
  /** Only the ones on the screen. One that arrives in the meantime stays new. */
  const markRead = async () => {
    const ids = (system: "events" | "camp") => unread.filter((n) => n.system === system).map((n) => n.id);
    const e = ids("events"), c = ids("camp");
    if (e.length) await readEvents.run({ ids: e });
    if (c.length) await readCamp.run({ ids: c });
  };
  // Camp's list still shows when IMAdventist can't be reached, and the other way round.
  const list = events.data || !notices.length ? events : fromCamp;
  return { list: { ...list, data: list.data && notices }, unread: unread.length, markRead, busy: readEvents.busy || readCamp.busy };
}
