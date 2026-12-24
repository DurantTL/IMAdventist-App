import { describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import { people } from "@/practice/accounts";
import { practiceCamp } from "@/practice/camp";
import { practiceEvents } from "@/practice/events";
import { linkOpen } from "@/data/areas";
import { tabsFor } from "@/data/person";
import { layoutFor, palettes } from "@/ui/theme";
import { maySave } from "@/data/app";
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
  it("never needs more than five buttons on a phone", () => { for (const p of people) expect(tabsFor([...p.roles, "director", "parent", "staff"], p.camp, true, false).main.length).toBeLessThanOrEqual(5); });
  it("closes an area a release has not opened", () => { const t = tabsFor(["director"], null, false, false, new Set(["events", "community"])); expect([...t.main, ...t.more].map((x) => x.id)).toEqual(["index", "events", "community", "me"]); });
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
    for (const [s, n] of [["camp", "health"], ["camp", "campers"], ["camp", "round"], ["camp", "care"], ["camp", "arrival"], ["events", "club"]]) expect(maySave(["x", s, n, {}]), n).toBe(false);
    expect(maySave(["x", "events", "registrations", {}])).toBe(true);
  });
});
describe("links from the systems", () => {
  it("stay closed when a release has not opened that area", () => {
    const open = new Set(["events", "community"] as const);
    for (const l of ["/", "/me/hidden", "/events/honors/register", "/community?show=chats", "web:club:reports"]) expect(linkOpen(l, open), l).toBe(true);
    for (const l of ["/camp", "/camp?week=jr1", "/family/slip/x", "/club", "/classes", "/office/review", "/arrive/x", "/care", "/campers/incident"]) expect(linkOpen(l, open), l).toBe(false);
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
