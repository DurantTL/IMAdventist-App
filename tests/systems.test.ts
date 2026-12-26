import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { campContract } from "@/contract/camp";
import { Refusal } from "@/contract/core";
import { eventsContract } from "@/contract/events";
import { httpCaller, NoSignal } from "@/data/http";
import { mockServer } from "../tools/mock-server";
import { contractDoc } from "../tools/write-contract";

/** The live client against the mock server: the same path a phone takes to a real system. */
const server = mockServer();
let root = "";
beforeAll(async () => { await new Promise<void>((r) => server.listen(0, "127.0.0.1", r)); root = `http://127.0.0.1:${(server.address() as AddressInfo).port}`; });
afterAll(() => { server.close(); });
const as = (id: string | null) => {
  const o = { token: async () => id, renew: async () => false };
  return { events: httpCaller(eventsContract, { ...o, baseUrl: `${root}/events/v1` }), camp: httpCaller(campContract, { ...o, baseUrl: `${root}/camp/v1/` }) };
};
let n = 0;
const rid = () => `test-rid-${++n}`;
const signature = { name: "Morgan Reed", drawing: "" };

describe("events and clubs", () => {
  it("shows events without signing in, and nothing private", async () => {
    const { events } = await as(null).events("events", {});
    expect(events.length).toBe(3);
    await expect(as(null).events("registrations", {})).rejects.toMatchObject({ code: "SIGN_IN_REQUIRED" });
  });
  it("registers a family once and opens the community", async () => {
    const morgan = as("morgan").events;
    expect((await morgan("feed", {})).spaces).toEqual([]);
    const r = await morgan("register", { eventId: "honors", people: [{ first: "Morgan", last: "Reed", adult: true }, { first: "Riley", last: "Reed", adult: false }], lodgingId: "tent", rid: rid() });
    expect(r).toMatchObject({ totalCents: 5000, paidCents: 0, lodging: "Tent site" });
    await expect(morgan("register", { eventId: "honors", people: [{ first: "Morgan", last: "Reed", adult: true }], lodgingId: null, rid: rid() })).rejects.toThrow(/already registered/);
    expect((await morgan("feed", {})).spaces).toHaveLength(1);
  });
  it("sends a repeated message once", async () => {
    const dana = as("dana").events; const id = rid();
    for (let i = 0; i < 3; i++) await dana("send", { groupId: "lounge", body: "We have a canopy.", replyToId: null, rid: id });
    expect((await dana("conversation", { groupId: "lounge" })).messages.filter((m) => m.body === "We have a canopy.")).toHaveLength(1);
  });
  it("marks a group read only when told, and never backwards", async () => {
    const dana = as("dana").events; const unread = async () => (await dana("groups", {})).groups.find((g) => g.id === "lounge")!.unread;
    const page = await dana("conversation", { groupId: "lounge" }); expect(await unread()).toBeGreaterThan(0);
    await dana("readGroup", { groupId: "lounge", messageId: page.messages.at(-1)!.id }); expect(await unread()).toBe(0);
    await dana("readGroup", { groupId: "lounge", messageId: page.messages[0]!.id }); expect(await unread()).toBe(0);
    const back = await dana("conversation", { groupId: "lounge", before: page.olderThan! }); expect(back.messages.some((m) => m.pinned)).toBe(false); expect(back.pinned).toEqual(page.pinned); expect(page.pinned).toHaveLength(1);
  });
  it("lets a parent read their teen’s group and not post", async () => {
    const morgan = as("morgan").events;
    await expect(morgan("conversation", { groupId: "tlt" })).rejects.toMatchObject({ code: "AGREEMENT_REQUIRED" });
    await morgan("acceptAgreement", { version: 1 });
    const c = await morgan("conversation", { groupId: "tlt" });
    expect(c.group.hasMinors).toBe(true); expect(c.me).toMatchObject({ readOnly: true, canSend: false });
    await expect(morgan("send", { groupId: "tlt", body: "Hello", replyToId: null, rid: rid() })).rejects.toThrow(/Only members post/);
    await expect(morgan("conversation", { groupId: "lounge" })).rejects.toThrow(/not in this group/);
  });
  it("keeps a reported message for reviewers after its author deletes it", async () => {
    const dana = as("dana").events; const taylor = as("taylor").events;
    await dana("send", { groupId: "lounge", body: "Something unkind", replyToId: null, rid: rid() });
    const m = (await taylor("conversation", { groupId: "lounge" })).messages.at(-1)!;
    await taylor("reportMessage", { groupId: "lounge", messageId: m.id, reason: "CONDUCT", detail: "" });
    await dana("deleteMessage", { groupId: "lounge", messageId: m.id });
    expect((await taylor("conversation", { groupId: "lounge" })).messages.at(-1)).toMatchObject({ state: "deleted", body: "" });
    expect((await taylor("review", {})).reports).toContainEqual(expect.objectContaining({ body: "Something unkind", deletedByAuthor: true }));
    await expect(dana("review", {})).rejects.toMatchObject({ status: 403 });
  });
  it("hides a blocked person’s posts", async () => {
    const dana = as("dana").events;
    await dana("block", { personId: "casey", on: true });
    expect((await dana("feed", {})).posts.some((p) => p.author.id === "casey")).toBe(false);
  });
  it("keeps teens out of event communities", async () => { expect((await as("jo").events("feed", {})).spaces).toEqual([]); });
  it("checks people in from a pass, once", async () => {
    const desk = as("taylor").events;
    expect(await desk("deskCheckIn", { eventId: "honors", pass: "IMA:R-1042-1", rid: rid() })).toEqual({ names: ["Riley R."], already: false });
    expect(await desk("deskCheckIn", { eventId: "honors", pass: "IMA:R-1042-1", rid: rid() })).toMatchObject({ already: true });
    expect(JSON.stringify(await desk("desk", { eventId: "honors" }))).not.toMatch(/IMA:|Cents/);
    await expect(desk("deskCheckIn", { eventId: "honors", pass: "nonsense", rid: rid() })).rejects.toThrow(/not for this event/);
  });
});

describe("leaders over many clubs", () => {
  // A youth admin starts the two-hour view first.
  beforeEach(async () => { await as("reese").events("startClubView", {}); });
  const names = async (id: string) => (await as(id).events("areaClubs", {})).clubs.map((c) => c.name);
  it("each see the clubs they look after, and no one else does", async () => {
    const jamie = await as("jamie").events("areaClubs", {});
    expect(jamie.scope).toBe("Pathfinder clubs"); expect(new Set(jamie.clubs.map((c) => c.kind))).toEqual(new Set(["pathfinder"]));
    expect((await names("reese")).length).toBeGreaterThan(jamie.clubs.length);
    expect(await names("blair")).toEqual(await names("reese")); expect(await names("skyler")).toEqual(await names("reese"));
    for (const id of ["dana", "morgan", "jo", "alex", "taylor", "sam", "noel"]) { await expect(as(id).events("areaClubs", {}), id).rejects.toMatchObject({ status: 403 }); await expect(as(id).events("areaClub", { clubId: "cedar-p" }), id).rejects.toMatchObject({ status: 403 }); }
  });
  it("open a club’s member names, but not outside their ministry, and nothing more about a member", async () => {
    const club = await as("jamie").events("areaClub", { clubId: "cedar-p" });
    expect(club.list).toHaveLength(club.members); expect(Object.keys(club.list[0]!).sort()).toEqual(["as", "id", "level", "name"]);
    expect(club.list.at(-1)).toMatchObject({ as: "staff", level: "" });
    expect(club.next).toMatchObject({ name: "Honors Weekend", going: 5, status: "confirmed" });
    await expect(as("jamie").events("areaClub", { clubId: "oak-a" })).rejects.toMatchObject({ status: 404 });
  });
  it("see what is past due, and only a clubs administrator sees the reviewed mark", async () => {
    const oak = await as("reese").events("areaClub", { clubId: "oak-a" });
    expect(oak.report).toBe("Adventurer report"); expect(oak.months.map((m) => m.status)).toContain("not submitted"); expect(oak.months.filter((m) => m.pastDue)).toHaveLength(1); expect(oak.months[0]).toMatchObject({ status: "not due yet", pastDue: false });
    const marks = async (id: string) => (await as(id).events("areaClub", { clubId: "cedar-p" })).months.map((m) => m.status);
    for (const id of ["jamie", "reese"]) expect(await marks(id), id).toEqual(["not due yet", "submitted", "submitted"]);
    for (const id of ["blair", "skyler"]) expect(await marks(id), id).toEqual(["not due yet", "reviewed", "reviewed"]);
  });
  it("hear nothing about past due reports before the second step", async () => { for (const id of ["jamie", "reese", "blair", "skyler"]) expect(JSON.stringify(await as(id).events("home", {})), id).not.toMatch(/past due|clubs/i); });
  it("send no member names in the list of clubs", async () => { expect(JSON.stringify(await as("reese").events("areaClubs", {}))).not.toContain("Ari P."); });
  it("youth admin: see clubs only while a recorded two-hour view is running", async () => {
    const reese = as("reese");
    const { needed, until } = await reese.events("clubView", {});
    expect(needed).toBe(true); expect(Date.parse(until!) - Date.now()).toBeGreaterThan(119 * 60_000); expect(Date.parse(until!) - Date.now()).toBeLessThanOrEqual(120 * 60_000);
    expect((await reese.events("startClubView", {})).until).toBe(until);
    vi.useFakeTimers({ now: Date.parse(until!) + 1, toFake: ["Date"] });
    try { await expect(reese.events("areaClubs", {})).rejects.toMatchObject({ code: "CLUB_VIEW_REQUIRED" }); expect((await reese.events("clubView", {})).until).toBeNull(); } finally { vi.useRealTimers(); }
    await reese.events("stopClubView", {});
    for (const ask of [reese.events("areaClubs", {}), reese.events("areaClub", { clubId: "cedar-p" })]) await expect(ask).rejects.toMatchObject({ status: 403, code: "CLUB_VIEW_REQUIRED" });
    for (const id of ["jamie", "blair", "skyler"]) expect(await as(id).events("clubView", {}), id).toEqual({ needed: false, until: null });
    for (const id of ["dana", "jamie", "sam"]) await expect(as(id).events("startClubView", {}), id).rejects.toMatchObject({ status: 403 });
  });
  it("change nothing in a club", async () => { await expect(as("reese").events("attendance", { clubId: "cedar-p", day: "2027-01-02", present: [], rid: rid() })).rejects.toMatchObject({ status: 403 }); });
  it("check people in only for their own events", async () => {
    const desks = async (id: string) => (await as(id).events("desks", {})).events.map((e) => e.id);
    expect(await desks("taylor")).toEqual(["honors", "womens", "campmeeting"]); expect(await desks("reese")).toEqual(["honors", "womens"]);
    expect(await desks("blair")).toEqual(["honors"]); expect(await desks("jamie")).toEqual([]); expect(await desks("sam")).toEqual([]);
    await expect(as("blair").events("desk", { eventId: "womens" })).rejects.toMatchObject({ status: 403 });
    await expect(as("reese").events("deskCheckIn", { eventId: "campmeeting", pass: "x", rid: rid() })).rejects.toMatchObject({ status: 403 });
    await expect(as("reese").events("review", {})).rejects.toMatchObject({ status: 403 });
  });
  it("keep camp and clubs apart", async () => {
    await expect(as("reese").camp("campers", {})).rejects.toMatchObject({ status: 403 });
    await expect(as("sam").events("areaClubs", {})).rejects.toMatchObject({ status: 403 });
  });
});

describe("camp", () => {
  const no4 = [false, false, false, false];
  it("gives each job only what it needs", async () => {
    const get = async (who: string) => (await as(who).camp("campers", {})).campers.find((c) => c.id === "riley")!;
    expect((await get("noel")).care?.allergies).toBe("Peanuts");
    expect((await get("pat")).medicines).toBe(0);
    expect((await get("kim")).care).toBeNull();
    await expect(as("kim").camp("round", {})).rejects.toMatchObject({ status: 403 });
    await expect(as("pat").camp("arrival", { camperId: "riley" })).rejects.toMatchObject({ status: 403 });
    await expect(as("dana").camp("campers", {})).rejects.toMatchObject({ status: 403 });
    await expect(as("dana").camp("health", { childId: "riley" })).rejects.toMatchObject({ status: 404 });
  });
  it("tells the nurse to count medicines the office could not see", async () => {
    const office = as("kim").camp; const nurse = as("noel").camp;
    await expect(office("checkIn", { camperId: "harper", filledIn: {}, counts: null, screening: [true, false, false, false], note: "", signature, rid: rid() })).rejects.toThrow(/Write down/);
    await office("checkIn", { camperId: "harper", filledIn: {}, counts: null, screening: no4, note: "", signature, rid: rid() });
    expect((await nurse("care", {})).uncounted).toMatchObject([{ camperId: "harper" }]);
    await nurse("countMedicines", { camperId: "harper", counts: { m2: 7, m3: 0 }, rid: rid() });
    const care = await nurse("care", {});
    expect(care.uncounted).toEqual([]); expect(care.notBrought).toMatchObject([{ medicine: "Inhaler" }]);
  });
  it("records a dose once, even from two tablets", async () => {
    await as("noel").camp("recordDose", { doseId: "m4", status: "given", rid: rid() });
    await expect(as("sam").camp("recordDose", { doseId: "m4", status: "given", rid: rid() })).rejects.toMatchObject({ code: "ALREADY_RECORDED" });
  });
  it("releases a camper only to the pickup list, with medicines returned", async () => {
    const nurse = as("noel").camp; const base = { camperId: "nova", idChecked: true as const, signature };
    await expect(nurse("checkOut", { ...base, who: "A stranger", returned: ["m4"], rid: rid() })).rejects.toThrow(/not on the pickup list/);
    await expect(nurse("checkOut", { ...base, who: "Sample parent of Nova", returned: [], rid: rid() })).rejects.toThrow(/returns the medicines/);
    await nurse("checkOut", { ...base, who: "Sample parent of Nova", returned: ["m4"], rid: rid() });
    expect((await nurse("campers", {})).campers.find((c) => c.id === "nova")).toMatchObject({ status: "home", leftWith: "Sample parent of Nova" });
  });
  it("shares a photo only when every child in it has a yes", async () => {
    const seen = (await as("morgan").camp("photos", {})).photos.map((p) => p.id);
    expect(seen).toEqual(["ph1", "ph2"]);
    await as("morgan").camp("setPhotos", { childId: "riley", choice: "no" });
    expect((await as("morgan").camp("photos", {})).photos).toEqual([]);
  });
  it("joins the waitlist when a week is full", async () => {
    expect(await as("morgan").camp("signUp", { childId: null, first: "Sample", last: "Child", age: 11, village: "female", weekId: "jr2", rid: rid() })).toMatchObject({ waitlisted: true });
  });
});

describe("the live client", () => {
  it("shows public information to someone with no account in that system", async () => {
    const refused = (status: number) => httpCaller(campContract, { baseUrl: `${root}/camp/v1`, token: async () => { throw new Refusal("You do not have a camp account.", "NO_ACCOUNT", status); }, renew: async () => false });
    expect((await refused(403)("info", {})).weeks.length).toBeGreaterThan(0);
    await expect(refused(403)("children", {})).rejects.toMatchObject({ code: "NO_ACCOUNT" });
    await expect(refused(500)("info", {})).rejects.toMatchObject({ status: 500 });
  });
  it("tells no signal apart from a no", async () => {
    const call = httpCaller(eventsContract, { baseUrl: "http://127.0.0.1:1", token: async () => "dana", renew: async () => false });
    await expect(call("events", {})).rejects.toBeInstanceOf(NoSignal);
  });
  it("renews an ended sign-in once and tries again", async () => {
    let token = "gone"; let renewed = 0;
    const call = httpCaller(eventsContract, { baseUrl: `${root}/events/v1`, token: async () => token, renew: async () => { renewed++; token = "dana"; return true; } });
    expect((await call("me", {})).name).toBe("Dana Sample"); expect(renewed).toBe(1);
  });
  it("keeps the written contract up to date", () => { expect(readFileSync("docs/API-CONTRACT.md", "utf8")).toBe(contractDoc()); });
});
