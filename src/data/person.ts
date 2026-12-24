import { config } from "@/config";
import type { CampRole } from "@/contract/camp";
import type { EventRole } from "@/contract/events";
import { useRead } from "./app";
import { useSession } from "./session";

export type TabId = "index" | "events" | "community" | "camp" | "family" | "club" | "classes" | "office" | "arrive" | "care" | "campers" | "me";
export type Tab = { id: TabId; label: string; icon: string; href: string };
const all: Record<TabId, Tab> = {
  index: { id: "index", label: "Home", icon: "home", href: "/" }, events: { id: "events", label: "Events", icon: "events", href: "/events" }, community: { id: "community", label: "Community", icon: "chat", href: "/community" },
  camp: { id: "camp", label: "Camp", icon: "camp", href: "/camp" }, family: { id: "family", label: "My Family", icon: "family", href: "/family" }, club: { id: "club", label: "My Club", icon: "club", href: "/club" }, classes: { id: "classes", label: "Classes", icon: "star", href: "/classes" },
  office: { id: "office", label: "Office", icon: "box", href: "/office" }, arrive: { id: "arrive", label: "Arrive", icon: "check", href: "/arrive" }, care: { id: "care", label: "Health", icon: "med", href: "/care" }, campers: { id: "campers", label: "Campers", icon: "users", href: "/campers" }, me: { id: "me", label: "Me", icon: "person", href: "/me" },
};

/**
 * Everyone has Home, Events, Community and Me, plus one button for what they do most. What is left
 * over shows in the side menu on a big screen and under Me on a phone.
 */
export function tabsFor(roles: EventRole[], campRole: CampRole | null, campFamily: boolean, visitor: boolean, open: typeof config.areas = config.areas): { main: Tab[]; more: Tab[] } {
  const has = (r: EventRole) => roles.includes(r);
  const desk = campRole === "director" || campRole === "nurse" || campRole === "office";
  const work: (TabId | false)[] = [
    !!campRole && open.has("campStaff") && desk && "arrive", !!campRole && open.has("campStaff") && (campRole === "director" || campRole === "nurse") && "care", !!campRole && open.has("campStaff") && "campers",
    has("staff") && open.has("office") && "office", has("director") && open.has("club") && "club", (has("teacher") || has("teen")) && open.has("classes") && "classes",
    (visitor || campFamily || has("parent")) && open.has("camp") && "camp", (has("parent") || has("teen")) && open.has("family") && "family",
  ];
  const jobs = work.filter((x): x is TabId => !!x);
  const community = !visitor && open.has("community");
  // Camp staff at work need two tools in reach, so Events moves to the menu for them.
  const main: TabId[] = campRole && jobs.includes("campers") ? ["index", ...jobs.filter((j) => ["arrive", "care", "campers"].includes(j)).slice(0, 2), ...(community ? ["community" as const] : []), "me"]
    : ["index", ...(open.has("events") ? ["events" as const] : []), ...(community ? ["community" as const] : []), ...jobs.slice(0, 1), "me"];
  const more = [...jobs, ...(open.has("events") ? ["events" as const] : []), ...(!campRole && !visitor && open.has("camp") ? ["camp" as const] : [])].filter((x, i, l) => !main.includes(x) && l.indexOf(x) === i);
  const name = (id: TabId): Tab => (id === "index" && campRole ? { ...all.index, label: "Today" } : id === "family" && !has("parent") ? { ...all.family, label: "My Progress", icon: "star" } : all[id]);
  return { main: main.map(name), more: more.map(name) };
}

export function usePerson() {
  const session = useSession();
  const events = useRead("events", "me", {}, { enabled: !!session });
  const camp = useRead("camp", "me", {}, { enabled: !!session && (config.areas.has("camp") || config.areas.has("campStaff")) });
  const roles = events.data?.roles ?? [];
  const campRole = camp.data?.role ?? null;
  return {
    session, visitor: !session, loading: session === undefined || (!!session && events.isPending && !events.error),
    me: events.data ?? null, roles, campRole, campFamily: !!camp.data?.family,
    tabs: tabsFor(roles, campRole, !!camp.data?.family, !session),
  };
}
