import { useDo, useRead } from "./app";
import { useAreas } from "./areas";
import { usePerson } from "./person";

/** One bell for both systems. Each keeps its own list, and only the phone puts them side by side. */
export function useNotices() {
  const p = usePerson();
  const areas = useAreas(), camp = (p.campFamily && areas.has("camp")) || (!!p.campRole && areas.has("campStaff"));
  const events = useRead("events", "notices", {}, { every: 60_000 }), fromCamp = useRead("camp", "notices", {}, { every: 60_000, enabled: camp });
  const readEvents = useDo("events", "readNotices"), readCamp = useDo("camp", "readNotices");
  const notices = [
    ...(events.data?.notices ?? []).map((n) => ({ ...n, system: "events" as const })),
    ...(camp ? fromCamp.data?.notices ?? [] : []).map((n) => ({ ...n, system: "camp" as const })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const unread = notices.filter((n) => !n.read);
  /** For IMAdventist, only the ones on the screen, so one that arrives in the meantime stays new. Camp marks all of its list at once. */
  const markRead = async () => {
    const e = unread.filter((n) => n.system === "events").map((n) => n.id);
    if (e.length) await readEvents.run({ ids: e });
    if (unread.some((n) => n.system === "camp")) await readCamp.run({});
  };
  /** Opening an alert reads it. Camp can only mark its whole list, so its alerts wait for the button. */
  const opened = (n: (typeof notices)[number]) => { if (!n.read && n.system === "events") void readEvents.run({ ids: [n.id] }); };
  // Camp's list still shows when IMAdventist can't be reached, and the other way round.
  const list = events.data || !notices.length ? events : fromCamp;
  return { list: { ...list, data: list.data && notices }, unread: unread.length, markRead, opened, busy: readEvents.busy || readCamp.busy };
}
