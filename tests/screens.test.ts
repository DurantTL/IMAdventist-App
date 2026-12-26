import { describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import type { Area } from "@/config";
import { people } from "@/practice/accounts";
import { practiceCamp } from "@/practice/camp";
import { practiceEvents } from "@/practice/events";
import { closeOp, groupOpen, linkOpen, reopenAll } from "@/data/areas";
import { ageOn, birthDay } from "@/ui/when";
import { tabsFor } from "@/data/person";
import { layoutFor, palettes } from "@/ui/theme";
import { joinPages, maySave } from "@/data/app";
import { deskFits, trimDesk, type DeskData } from "@/data/desk-list";
import { staysOff, type Contract } from "@/contract/core";
import { campContract } from "@/contract/camp";
vi.mock("react-native", () => ({ Platform: { OS: "web" }, AppState: { currentState: "active", addEventListener: () => {} }, useWindowDimensions: () => ({ width: 1, height: 1 }) }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: {} }));
vi.mock("@react-native-community/netinfo", () => ({ default: {} }));
vi.mock("expo-secure-store", () => ({})); vi.mock("expo-crypto", () => ({})); vi.mock("expo-auth-session", () => ({})); vi.mock("expo-web-browser", () => ({ maybeCompleteAuthSession: () => {} }));

const tabs = (id: string) => { const p = people.find((x) => x.id === id)!; const t = tabsFor(p.roles, p.camp, p.family, false); return { main: t.main.map((x) => x.label), more: t.more.map((x) => x.label) }; };
describe("the menu", () => {
  it("shows what fits each person", () => {
    expect(tabs("dana").main).toEqual(["Home", "Events", "Community", "My Club", "Me"]);
    expect(tabs("morgan")).toEqual({ main: ["Home", "Events", "Community", "Camp", "Me"], more: ["My Family"] });
    expect(tabs("noel").main).toEqual(["Today", "Arrive", "Health", "Community", "Me"]);
    expect(tabs("pat")).toEqual({ main: ["Today", "Campers", "Community", "Me"], more: ["Events"] });
    expect([...tabs("kim").main, ...tabs("kim").more]).not.toContain("Health");
    expect(tabsFor([], null, false, true).main.map((x) => x.label)).toEqual(["Home", "Events", "Camp", "Me"]);
  });
  it("never needs more than five buttons on a phone", () => { for (const p of people) for (const side of ["clubs", "camp"] as const) expect(tabsFor([...p.roles, "director", "parent", "staff"], p.camp, true, false, undefined, side).main.length).toBeLessThanOrEqual(5); });
  it("gives leaders over many clubs a Clubs button, and no switch", () => {
    for (const id of ["jamie", "reese", "blair"]) expect(tabs(id).main, id).toEqual(["Home", "Events", "Community", "Clubs", "Me"]);
    expect(tabs("jamie").more).not.toContain("Office"); expect(tabs("reese").more).toContain("Office");
    for (const p of people) expect(tabsFor(p.roles, p.camp, p.family, false).both, p.id).toBe(p.id === "skyler");
  });
  it("keeps club work and camp work on their own sides", () => {
    const at = (side: "clubs" | "camp", open?: Set<Area>) => { const t = tabsFor(["youthAdmin"], "director", false, false, open, side); return { main: t.main.map((x) => x.label), more: t.more.map((x) => x.label), both: t.both }; };
    expect(at("clubs")).toEqual({ main: ["Home", "Events", "Community", "Clubs", "Me"], more: ["Office"], both: true });
    expect(at("camp")).toEqual({ main: ["Today", "Arrive", "Health", "Community", "Me"], more: ["Campers", "Events"], both: true });
    // A release with only one of the two open has nothing to switch between.
    expect(at("camp", new Set<Area>(["events", "community", "clubs"]))).toEqual({ main: ["Home", "Events", "Community", "Clubs", "Me"], more: [], both: false });
  });
  it("closes an area a release has not opened", () => { const t = tabsFor(["director"], null, false, false, new Set(["events", "community"])); expect([...t.main, ...t.more].map((x) => x.id)).toEqual(["index", "events", "community", "me"]); });
});
describe("a part a system has not turned on", () => {
  it("is hidden once everything it asks for is off, and tried again at the next sign-in", () => {
    closeOp("feed"); expect(groupOpen("community")).toBe(true); closeOp("groups"); expect(groupOpen("community")).toBe(false); expect(groupOpen("events")).toBe(true);
    reopenAll(); expect(groupOpen("community")).toBe(true);
  });
  it("hides Health when camp turns its health tools off", () => { const t = tabsFor([], "nurse", false, false, undefined, "camp", true); expect([...t.main, ...t.more].map((x) => x.id)).not.toContain("care"); });
});
describe("a birth date", () => {
  it("is read the way people type it, and nothing else", () => {
    const now = new Date(2026, 11, 26);
    for (const t of ["6/30/2015", "06-30-2015", "2015-06-30", " 6/30/2015 "]) expect(birthDay(t, now), t).toBe("2015-06-30");
    for (const t of ["", "30/6/2015", "2/30/2015", "6/30/15", "6/30/2027", "6/30/1800"]) expect(birthDay(t, now), t).toBe("");
    expect(ageOn("2015-06-30", "2026-06-29")).toBe(10); expect(ageOn("2015-06-30", "2026-06-30")).toBe(11);
  });
});
describe("sizes", () => {
  it("follows the window, not the device", () => {
    expect(layoutFor(390, 844)).toMatchObject({ nav: "bar", wide: false }); expect(layoutFor(844, 390)).toMatchObject({ nav: "rail", short: true });
    expect(layoutFor(820, 1180)).toMatchObject({ nav: "rail", wide: true }); expect(layoutFor(1366, 1024)).toMatchObject({ nav: "side", split: true });
    expect(layoutFor(375, 1024).nav).toBe("bar");
  });
});
describe("colors", () => {
  const light = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as [number, number, number]; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m) as [number, number]; return (x + 0.05) / (y + 0.05); };
  it("are easy to read in light and dark", () => { for (const [name, c] of Object.entries(palettes)) for (const [f, b] of [["text", "bg"], ["text", "card"], ["soft", "bg"], ["soft", "card"], ["title", "card"], ["onGreen", "green"], ["greenText", "greenSoft"], ["onGold", "gold"], ["goldText", "goldSoft"], ["redText", "redSoft"], ["text", "press"]] as const) expect(ratio(c[f], c[b]), `${name}: ${f} on ${b}`).toBeGreaterThanOrEqual(4.5); });
});
describe("what is saved on the device", () => {
  it("leaves out health information and rosters", () => {
    for (const [s, n] of [["camp", "form"], ["camp", "campers"], ["camp", "round"], ["camp", "care"], ["camp", "arrival"], ["events", "club"], ["events", "areaClubs"], ["events", "areaClub"], ["events", "desks"], ["events", "desk"], ["events", "classes"], ["events", "review"], ["camp", "threads"]]) expect(maySave(["x", s, n, {}]), n).toBe(false);
    expect(maySave(["x", "events", "registrations", {}])).toBe(true);
  });
  it("leaves out an unsent message to the camp nurse, and keeps one to the office", () => {
    const { message } = campContract as Contract;
    expect(staysOff(message!, { threadId: null, to: "nurse" })).toBe(true); expect(staysOff(message!, { threadId: null, to: "office" })).toBe(false);
  });
});
describe("the check-in list kept for one event", () => {
  const data = () => practiceEvents().run("taylor", "desk", { eventId: "honors" }) as DeskData;
  it("holds names, parties and check-in state only", () => {
    const kept = trimDesk(data()); expect(kept.parties.every((p) => p.lodging === "")).toBe(true);
    expect(Object.keys(kept.parties[0]!.people[0]!).sort()).toEqual(["checkedInAt", "id", "name", "seeDesk"]);
  });
  it("opens only for the same person, until the event ends", () => {
    const saved = { person: "taylor", data: trimDesk(data()) }, end = Date.parse(saved.data.event.endsAt);
    expect(deskFits(saved, "taylor", end - 1)).toBe(true); expect(deskFits(saved, "taylor", end)).toBe(false);
    expect(deskFits(saved, "blair", end - 1)).toBe(false); expect(deskFits(saved, null, end - 1)).toBe(false); expect(deskFits(null, "taylor")).toBe(false);
  });
});
describe("a club with several teams", () => {
  it("shows the sign-up that is furthest along, and counts the people going", () => {
    const events = practiceEvents(), team = events.db.registrations.find((r) => r.id === "R-1043")!;
    const next = () => (events.run("jamie", "areaClub", { clubId: "cedar-p" }) as { next: { status: string; going: number } }).next;
    team.status = "confirmed"; events.db.registrations.push({ ...structuredClone(team), id: "R-2", status: "waitlisted" }); expect(next()).toMatchObject({ status: "confirmed", going: 5 });
    team.status = "cancelled"; expect(next()).toMatchObject({ status: "waitlisted", going: 0 });
    team.status = "submitted"; expect(next()).toMatchObject({ status: "submitted", going: 5 });
  });
});
describe("a long chat", () => {
  const read = (events: ReturnType<typeof practiceEvents>, before?: string) => events.run("dana", "conversation", { groupId: "lounge", before }) as Parameters<typeof joinPages>[0][number];
  it("goes back page by page to the first message, with none missing or twice", () => {
    const events = practiceEvents(), pages = [read(events)];
    // A new message in between must not shift the older pages.
    events.run("dana", "send", { groupId: "lounge", body: "New one", replyToId: null, rid: "test-older-1" });
    while (pages.at(-1)!.olderThan) pages.push(read(events, pages.at(-1)!.olderThan!));
    expect(pages.length).toBeGreaterThan(2);
    const all = events.db.groups.find((g) => g.id === "lounge")!.messages.map((m) => m.id);
    expect(pages.flatMap((p) => p.messages)).toHaveLength(all.length - 1); expect(joinPages(pages).map((m) => m.id)).toEqual(all.slice(0, -1));
    expect(joinPages([pages[0]!, pages[0]!])).toHaveLength(pages[0]!.messages.length);
  });
});
describe("links from the systems", () => {
  it("stay closed when a release has not opened that area", () => {
    const open = new Set(["events", "community"] as const);
    for (const l of ["/", "/me/hidden", "/events/honors/register", "/community?show=chats", "web:club:reports"]) expect(linkOpen(l, open), l).toBe(true);
    for (const l of ["/camp", "/camp?week=jr1", "/family", "/club", "/clubs", "/clubs/x", "/classes", "/office/review", "/arrive/x", "/care", "/campers/incident"]) expect(linkOpen(l, open), l).toBe(false);
    expect(linkOpen("/camp/messages", new Set(["campStaff"] as const))).toBe(true);
  });
  it("open a page that exists", () => {
    const events = practiceEvents(), camp = practiceCamp();
    const links = people.flatMap((p) => [...(events.run(p.id, "home", {}) as { todos: { link: string }[] }).todos, ...(events.run(p.id, "notices", {}) as { notices: { link: string }[] }).notices, ...(p.camp ? (camp.run(p.id, "today", {}) as { todos: { link: string }[] }).todos : [])].map((x) => x.link));
    expect(links.length).toBeGreaterThan(10);
    const page = (link: string) => { let at = ["src/app/(tabs)"]; for (const part of link.slice(1).split("/")) at = at.flatMap((d) => [`${d}/${part}`, `${d}/[id]`, `${d}/[group]`]).filter((d) => existsSync(d) || existsSync(`${d}.tsx`)); return at.some((d) => existsSync(`${d}.tsx`) || existsSync(`${d}/index.tsx`)); };
    for (const l of links) if (!l.startsWith("web:")) expect(page(l), l).toBe(true);
  });
});
