import { config, type Area } from "@/config";
import { campRoles, type CampRole } from "@/contract/camp";
import type { EventRole } from "@/contract/events";
import { useRead } from "./app";
import { useAreas } from "./areas";
import { usePrefs, type Side } from "./prefs";
import { useSession } from "./session";

export type TabId = "index" | "events" | "community" | "camp" | "family" | "club" | "clubs" | "classes" | "office" | "arrive" | "care" | "campers" | "me";
export type Tab = { id: TabId; label: string; icon: string; href: string };
const all: Record<TabId, Tab> = {
  index: { id: "index", label: "Home", icon: "home", href: "/" }, events: { id: "events", label: "Events", icon: "events", href: "/events" }, community: { id: "community", label: "Community", icon: "chat", href: "/community" },
  camp: { id: "camp", label: "Camp", icon: "camp", href: "/camp" }, family: { id: "family", label: "My Family", icon: "family", href: "/family" }, club: { id: "club", label: "My Club", icon: "club", href: "/club" }, clubs: { id: "clubs", label: "Clubs", icon: "club", href: "/clubs" }, classes: { id: "classes", label: "Classes", icon: "star", href: "/classes" },
  office: { id: "office", label: "Office", icon: "box", href: "/office" }, arrive: { id: "arrive", label: "Arrive", icon: "check", href: "/arrive" }, care: { id: "care", label: "Health", icon: "med", href: "/care" }, campers: { id: "campers", label: "Campers", icon: "users", href: "/campers" }, me: { id: "me", label: "Me", icon: "person", href: "/me" },
};

export const looksAfterClubs = (roles: EventRole[]) => roles.some((r) => r === "areaCoordinator" || r === "youthAdmin" || r === "clubsAdmin");

const jobs = {
  arrive: ["director", "nurse", "office"], care: ["director", "nurse"], campers: campRoles, incident: campRoles,
  note: ["director", "nurse", "counselor"], families: ["director", "nurse", "office"],
} satisfies Record<string, readonly CampRole[]>;
export type CampPage = keyof typeof jobs;
/** Which camp job opens which page. Camp checks again for itself. */
export const campCan = (page: CampPage, { role, healthOff }: { role: CampRole | null; healthOff: boolean }) => !!role && (jobs[page] as readonly CampRole[]).includes(role) && !(page === "care" && healthOff);

/** Which side of the switch a page group belongs to. The rest belong to both. */
export const sideOf = (id: string): Side | null => (["arrive", "care", "campers"].includes(id) ? "camp" : ["clubs", "club", "office", "classes"].includes(id) ? "clubs" : null);

/**
 * Everyone has Home, Events, Community and Me, plus one button for what they do most. What is left
 * over shows in the side menu on a big screen and under Me on a phone.
 *
 * Someone with a club job and a camp job (`both`) has two sides and a switch between them. Each side's
 * menu holds only its own tools, so camp work never sits among club work.
 */
export function tabsFor(roles: EventRole[], campRole: CampRole | null, campFamily: boolean, visitor: boolean, open: ReadonlySet<Area> = config.areas, side: Side = "clubs", healthOff = false): { main: Tab[]; more: Tab[]; both: boolean; atCamp: boolean } {
  const has = (r: EventRole) => roles.includes(r);
  const camp = (page: CampPage) => open.has("campStaff") && campCan(page, { role: campRole, healthOff });
  const leads = looksAfterClubs(roles);
  const work: (TabId | false)[] = [
    camp("arrive") && "arrive", camp("care") && "care", camp("campers") && "campers",
    leads && open.has("clubs") && "clubs", (has("staff") || has("youthAdmin") || has("clubsAdmin")) && open.has("office") && "office", has("director") && open.has("club") && "club", (has("teacher") || has("teen")) && open.has("classes") && "classes",
    (visitor || campFamily || has("parent")) && open.has("camp") && "camp", (has("parent") || has("teen")) && open.has("family") && "family",
  ];
  const found = work.filter((x): x is TabId => !!x);
  const both = found.includes("campers") && (found.includes("clubs") || found.includes("club"));
  const tools = both ? found.filter((x) => sideOf(x) !== (side === "camp" ? "clubs" : "camp")) : found;
  const atCamp = found.includes("campers") && (!both || side === "camp");
  const community = !visitor && open.has("community");
  // Camp staff at work need two tools in reach, so Events moves to the menu for them.
  const main: TabId[] = atCamp ? ["index", ...tools.filter((j) => ["arrive", "care", "campers"].includes(j)).slice(0, 2), ...(community ? ["community" as const] : []), "me"]
    : ["index", ...(open.has("events") ? ["events" as const] : []), ...(community ? ["community" as const] : []), ...tools.slice(0, 1), "me"];
  const more = [...tools, ...(open.has("events") ? ["events" as const] : []), ...(!campRole && !visitor && open.has("camp") ? ["camp" as const] : [])].filter((x, i, l) => !main.includes(x) && l.indexOf(x) === i);
  const name = (id: TabId): Tab => (id === "index" && atCamp ? { ...all.index, label: "Today" } : id === "family" && !has("parent") ? { ...all.family, label: "My Progress", icon: "star" } : all[id]);
  return { main: main.map(name), more: more.map(name), both, atCamp };
}

export function usePerson() {
  const session = useSession();
  const events = useRead("events", "me", {}, { enabled: !!session });
  const camp = useRead("camp", "me", {}, { enabled: !!session && (config.areas.has("camp") || config.areas.has("campStaff")) });
  const { side } = usePrefs();
  const open = useAreas();
  const healthOff = !!camp.data?.healthOff;
  const roles = events.data?.roles ?? [];
  const campRole = camp.data?.role ?? null;
  const tabs = tabsFor(roles, campRole, !!camp.data?.family, !session, open, side, healthOff);
  return {
    session, visitor: !session, loading: session === undefined || (!!session && events.isPending && !events.error),
    me: events.data ?? null, roles, campRole, campFamily: !!camp.data?.family,
    /** Camp has turned its health tools off. */
    healthOff,
    /** Has a club job and a camp job, and which side is showing. */
    both: tabs.both, side, atCamp: tabs.atCamp,
    tabs,
  };
}
