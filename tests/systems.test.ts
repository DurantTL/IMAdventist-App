import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { campContract } from "@/contract/camp";
import { leftOut, tellCheckIn } from "@/data/desk-list";
import { Refusal } from "@/contract/core";
import { eventsContract } from "@/contract/events";
import { httpCaller, NoSignal, waitFor } from "@/data/http";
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
const signature = { name: "Morgan Reed" };
const doneAt = new Date().toISOString();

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
    const feed = async () => (await dana("feed", {})).posts;
    const theirs = (await feed()).find((p) => !p.isOwn && p.state === "shown")!;
    await dana("block", { from: { kind: "post", eventId: theirs.eventId, postId: theirs.id } });
    expect((await feed()).some((p) => p.author.name === theirs.author.name)).toBe(false);
    const { people } = await dana("blocks", {}); expect(people).toMatchObject([{ name: theirs.author.name }]);
    await dana("unblock", { blockId: people[0]!.id }); expect((await feed()).some((p) => p.id === theirs.id)).toBe(true);
  });
  it("pages back through posts, with none missing or twice", async () => {
    const dana = as("dana").events; const seen: string[] = []; let before: string | undefined, pages = 0;
    do { const p = await dana("feed", before ? { before } : {}); seen.push(...p.posts.map((x) => x.id)); before = p.olderThan ?? undefined; pages++; } while (before && pages < 20);
    expect(pages).toBeGreaterThan(1); expect(new Set(seen).size).toBe(seen.length);
  });
  it("keeps a removed post, without its words, only while it has answers", async () => {
    const morgan = as("morgan").events; const { spaces } = await morgan("feed", {}); const eventId = spaces[0]!.eventId;
    await morgan("acceptConduct", { eventId, version: spaces[0]!.conductVersion });
    const post = (body: string, parentId: string | null = null) => morgan("post", { eventId, body, topic: "GENERAL", parentId, rid: rid() }), find = async (id: string) => (await morgan("feed", {})).posts.find((p) => p.id === id);
    await post("Bring a chair."); const id = (await morgan("feed", {})).posts.find((p) => p.body === "Bring a chair.")!.id;
    await post("Will do.", id); await morgan("deletePost", { eventId, postId: id });
    expect(await find(id)).toMatchObject({ state: "deleted", body: "", canReply: false, replies: [{ body: "Will do." }] });
    await morgan("deletePost", { eventId, postId: (await find(id))!.replies[0]!.id }); expect(await find(id)).toBeUndefined();
  });
  it("sends sign-ups that need the full form to the website", async () => {
    await expect(as("morgan").events("register", { eventId: "womens", people: [{ first: "Morgan", last: "Reed", adult: true }], lodgingId: null, rid: rid() })).rejects.toMatchObject({ status: 409, code: "USE_WEBSITE" });
  });
  it("turns down attendance based on an old list", async () => {
    const dana = as("dana").events; const club = (await dana("club", {})).clubs[0]!;
    const note = club.meetings[0]!, save = (version: string, meetingId: string | null = note.id) => dana("attendance", { clubId: club.id, day: "2027-01-02", meetingId, version, members: club.members.map((m, i) => ({ id: m.id, present: i === 0 })), rid: rid() });
    await save(note.version); await expect(save(note.version)).rejects.toMatchObject({ status: 409, code: "CONFLICT" });
    // The day has a note already, so a new one is not made beside it.
    await expect(save("", null)).rejects.toMatchObject({ code: "CONFLICT" });
    expect((await dana("club", {})).clubs[0]!.meetings[0]!.present).toHaveLength(1);
  });
  it("marks only the alerts it was told about", async () => {
    const dana = as("dana").events; const fresh = (await dana("notices", {})).notices.filter((x) => !x.read); expect(fresh.length).toBeGreaterThan(0);
    await dana("readNotices", { ids: [fresh[0]!.id] }); expect((await dana("notices", {})).notices.filter((x) => !x.read)).toHaveLength(fresh.length - 1);
  });
  it("keeps teens out of event communities", async () => { expect((await as("jo").events("feed", {})).spaces).toEqual([]); });
  it("checks people in from a pass, once", async () => {
    const desk = as("taylor").events;
    const scan = { eventId: "honors", pass: "IMA:R-1042-1", doneAt };
    expect((await desk("deskCheckIn", { ...scan, rid: rid() })).people).toMatchObject([{ name: "Riley R.", result: "in" }]);
    expect((await desk("deskCheckIn", { ...scan, rid: rid() })).people).toMatchObject([{ result: "already" }]);
    expect(JSON.stringify(await desk("desk", { eventId: "honors" }))).not.toMatch(/IMA:|Cents/);
    await expect(desk("deskCheckIn", { eventId: "honors", pass: "nonsense", doneAt, rid: rid() })).rejects.toThrow(/not for this event/);
  });
  it("answers for each person in a party, and says who must see the desk", async () => {
    const desk = as("taylor").events, { parties } = await desk("desk", { eventId: "honors" }), people = parties.find((p) => p.id === "R-1043")!.people;
    const answer = await desk("deskCheckIn", { eventId: "honors", personIds: people.map((p) => p.id), doneAt, rid: rid() });
    expect(answer.people.map((p) => p.result)).toEqual(["in", "in", "in", "see desk", "in"]);
    expect(tellCheckIn(answer)).toEqual({ bad: true, text: "Checked in: Ari P., Bo L., Cam R., Lee Sample. Must see someone at the desk: Dee S." });
    expect(leftOut(answer)).toMatch(/^1 of 5 people were not checked in/); expect(leftOut(answer)).not.toContain("Dee");
  });
  it("does not let a late check-in undo a staff correction", async () => {
    const desk = as("taylor").events, one = { eventId: "honors", personIds: ["R-1044-1"] }, before = new Date(Date.now() - 60_000).toISOString();
    await desk("deskCheckIn", { ...one, doneAt: before, rid: rid() }); await desk("deskUndo", { eventId: "honors", personId: "R-1044-1" });
    expect((await desk("deskCheckIn", { ...one, doneAt: before, rid: rid() })).people).toMatchObject([{ result: "not done" }]);
    const now = async () => (await desk("desk", { eventId: "honors" })).parties.find((p) => p.id === "R-1044")!.people[0]!.checkedInAt;
    expect(await now()).toBeNull(); await desk("deskCheckIn", { ...one, doneAt: new Date(Date.now() + 5).toISOString(), rid: rid() }); expect(await now()).not.toBeNull();
  });
  it("keeps a class mark that is already in the honor record", async () => {
    await expect(as("alex").events("markStudent", { classId: "c1", studentId: "bo", mark: "none", rid: rid() })).rejects.toThrow(/honor record/);
    await as("alex").events("markStudent", { classId: "c1", studentId: "ari", mark: "here", rid: rid() });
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
    expect(club.next).toMatchObject({ name: "Honors Weekend", going: 5, status: "submitted" });
    await expect(as("jamie").events("areaClub", { clubId: "oak-a" })).rejects.toMatchObject({ status: 404 });
  });
  it("see what is past due, and only a clubs administrator sees the reviewed mark", async () => {
    const oak = await as("reese").events("areaClub", { clubId: "oak-a" });
    expect(new Set(oak.months.map((m) => m.report))).toEqual(new Set(["Adventurer report"])); expect(oak.months.map((m) => m.status)).toContain("not submitted"); expect(oak.months.filter((m) => m.pastDue)).toHaveLength(1); expect(oak.months[0]).toMatchObject({ status: "not due yet", pastDue: false });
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
    // Starting again ends the first view and gives a new two hours.
    vi.useFakeTimers({ now: Date.now() + 30 * 60_000, toFake: ["Date"] });
    let later: string; try { later = (await reese.events("startClubView", {})).until!; } finally { vi.useRealTimers(); }
    expect(Date.parse(later) - Date.parse(until!)).toBeGreaterThan(29 * 60_000);
    vi.useFakeTimers({ now: Date.parse(later) + 1, toFake: ["Date"] });
    try { await expect(reese.events("areaClubs", {})).rejects.toMatchObject({ code: "CLUB_VIEW_REQUIRED" }); expect((await reese.events("clubView", {})).until).toBeNull(); } finally { vi.useRealTimers(); }
    await reese.events("stopClubView", {});
    for (const ask of [reese.events("areaClubs", {}), reese.events("areaClub", { clubId: "cedar-p" })]) await expect(ask).rejects.toMatchObject({ status: 403, code: "CLUB_VIEW_REQUIRED" });
    for (const id of ["jamie", "blair", "skyler"]) expect(await as(id).events("clubView", {}), id).toEqual({ needed: false, until: null });
    for (const id of ["dana", "jamie", "sam"]) await expect(as(id).events("startClubView", {}), id).rejects.toMatchObject({ status: 403 });
  });
  it("change nothing in a club", async () => { await expect(as("reese").events("attendance", { clubId: "cedar-p", day: "2027-01-02", meetingId: null, version: "", members: [], rid: rid() })).rejects.toMatchObject({ status: 403 }); });
  it("check people in only for their own events", async () => {
    const desks = async (id: string) => (await as(id).events("desks", {})).events.map((e) => e.id);
    expect(await desks("taylor")).toEqual(["honors", "womens", "campmeeting"]); expect(await desks("reese")).toEqual(["honors", "womens"]);
    expect(await desks("blair")).toEqual(["honors"]); expect(await desks("jamie")).toEqual([]); expect(await desks("sam")).toEqual([]);
    await expect(as("blair").events("desk", { eventId: "womens" })).rejects.toMatchObject({ status: 403 });
    await expect(as("reese").events("deskCheckIn", { eventId: "campmeeting", pass: "x", doneAt, rid: rid() })).rejects.toMatchObject({ status: 403 });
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
    expect((await get("noel")).care?.allergies).toBe("Peanuts"); expect((await get("noel")).medicines).toEqual({ toCount: 1, toReturn: 0 });
    expect(await get("pat")).toMatchObject({ medicines: null, pickup: null });
    expect((await get("kim")).care).toBeNull();
    await expect(as("kim").camp("round", {})).rejects.toMatchObject({ status: 403 });
    await expect(as("pat").camp("arrival", { camperId: "riley" })).rejects.toMatchObject({ status: 403 });
    await expect(as("dana").camp("campers", {})).rejects.toMatchObject({ status: 403 });
    await expect(as("dana").camp("form", { camperId: "riley" })).rejects.toMatchObject({ status: 403 });
  });
  it("waits for the medicine count before check-in, whoever asks", async () => {
    const office = as("kim").camp; const nurse = as("noel").camp; const base = { camperId: "harper", filledIn: {}, careVersion: 1, note: "", signature, doneAt };
    await expect(office("checkIn", { ...base, screening: no4, rid: rid() })).rejects.toThrow(/counts the medicines first/);
    await expect(nurse("checkIn", { ...base, screening: no4, rid: rid() })).rejects.toThrow(/counts the medicines first/);
    expect((await nurse("care", {})).uncounted.map((k) => k.camperId)).toContain("harper");
    await expect(nurse("countMedicines", { camperId: "harper", counts: { m2: 7 }, seen: 0, rid: rid(), doneAt })).rejects.toThrow(/Count each/);
    await nurse("countMedicines", { camperId: "harper", counts: { m2: 7, m3: 0 }, seen: 0, rid: rid(), doneAt });
    // A count made on another tablet before that one, but sent after it.
    await expect(as("sam").camp("countMedicines", { camperId: "harper", counts: { m2: 1, m3: 1 }, seen: 0, rid: rid(), doneAt })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(office("checkIn", { ...base, screening: [true, false, false, false], rid: rid() })).rejects.toThrow(/Write down/);
    await office("checkIn", { ...base, screening: no4, rid: rid() });
    expect((await nurse("care", {})).notBrought).toMatchObject([{ medicine: "Inhaler" }]);
  });
  it("records a planned dose once, even from two tablets, and only for today", async () => {
    const { day } = await as("noel").camp("round", {}); const dose = { doseId: "m4", seen: 0, status: "given" as const, doneAt };
    await expect(as("noel").camp("recordDose", { ...dose, day: "2020-01-01", rid: rid() })).rejects.toThrow(/another day/);
    await as("noel").camp("recordDose", { ...dose, day, rid: rid() });
    await expect(as("sam").camp("recordDose", { ...dose, day, rid: rid() })).rejects.toMatchObject({ code: "ALREADY_RECORDED" });
  });
  it("gives an as-needed medicine more than once, but not twice from the same look", async () => {
    const nurse = as("noel").camp; const { day } = await nurse("round", {}); const dose = { doseId: "m5", day, status: "given" as const, doneAt };
    const given = async () => (await nurse("round", {})).doses.find((d) => d.id === "m5"), at = (h: number) => new Date(new Date().setHours(h, 15)).toISOString();
    await nurse("recordDose", { ...dose, doneAt: at(9), seen: 0, rid: rid() });
    await expect(as("sam").camp("recordDose", { ...dose, seen: 0, rid: rid() })).rejects.toMatchObject({ code: "CONFLICT" });
    await nurse("recordDose", { ...dose, doneAt: at(14), seen: 1, rid: rid() }); expect(await given()).toMatchObject({ asNeeded: true, givenToday: 2, status: "due", when: "2:15 PM" });
    await nurse("recordDose", { ...dose, doneAt: at(16), status: "due", seen: 2, rid: rid() }); expect(await given()).toMatchObject({ givenToday: 1, when: "9:15 AM" });
  });
  it("releases a camper only to the pickup list, after medicines go back", async () => {
    const nurse = as("noel").camp, office = as("kim").camp; const base = { camperId: "nova", idChecked: true as const, signature, doneAt };
    await expect(office("checkOut", { ...base, who: "A stranger", rid: rid() })).rejects.toThrow(/not on the pickup list/);
    await expect(office("checkOut", { ...base, who: "Sample parent of Nova", rid: rid() })).rejects.toThrow(/returns the medicines/);
    await expect(office("returnMedicines", { camperId: "nova", medicineIds: ["m4"], rid: rid(), doneAt })).rejects.toMatchObject({ status: 403 });
    await nurse("returnMedicines", { camperId: "nova", medicineIds: ["m4"], rid: rid(), doneAt });
    await office("checkOut", { ...base, who: "Sample parent of Nova", rid: rid() });
    expect((await nurse("campers", {})).campers.find((c) => c.id === "nova")).toMatchObject({ status: "home", leftWith: "Sample parent of Nova" });
  });
  it("adds a medicine that was not on the form", async () => {
    const nurse = as("noel").camp; const add = { camperId: "avery", name: "Eye drops", dose: "1 drop", time: "9:00 PM", brought: 1, rid: rid(), doneAt };
    await expect(as("kim").camp("addMedicine", add)).rejects.toMatchObject({ status: 403 });
    await nurse("addMedicine", add); await nurse("addMedicine", add);
    expect((await nurse("round", {})).doses.filter((d) => d.medicine === "Eye drops")).toHaveLength(1);
  });
  it("takes missing answers at the desk, but not an unfinished health form", async () => {
    const office = as("kim").camp, base = { filledIn: {}, careVersion: 1, screening: no4, note: "", signature, doneAt };
    const needs = async (id: string) => (await office("campers", {})).campers.find((c) => c.id === id)!.missing.map((m) => m.key);
    expect(await needs("quinn")).toEqual(["form"]); expect(await needs("rowan")).toEqual(["activity"]);
    await expect(office("checkIn", { ...base, camperId: "quinn", rid: rid() })).rejects.toThrow(/finishes the health form/);
    await expect(office("checkIn", { ...base, camperId: "rowan", rid: rid() })).rejects.toThrow(/missing answers/);
    await expect(office("checkIn", { ...base, camperId: "rowan", careVersion: 9, filledIn: { activity: "craft" }, rid: rid() })).rejects.toThrow(/care statement/);
    await office("checkIn", { ...base, camperId: "rowan", filledIn: { activity: "craft" }, rid: rid() });
    await expect(office("undoArrival", { camperId: "rowan", step: "checkOut" })).rejects.toMatchObject({ code: "CONFLICT" });
    await office("undoArrival", { camperId: "rowan", step: "checkIn" }); expect(await needs("rowan")).toEqual([]);
  });
  it("has the parent sign again when a medicine is added before check-in", async () => {
    const nurse = as("noel").camp, add = { camperId: "emerson", name: "Eye drops", dose: "1 drop", brought: 1, doneAt };
    await expect(nurse("addMedicine", { ...add, time: "3:07 AM", rid: rid() })).rejects.toThrow(/from the list/);
    await nurse("addMedicine", { ...add, time: "9:00 PM", rid: rid() });
    expect((await nurse("campers", {})).campers.find((c) => c.id === "emerson")!.missing).toMatchObject([{ key: "signature" }]);
  });
  it("names no health matter in what the device keeps", async () => {
    await as("noel").camp("addVisit", { camperId: "avery", text: "Headache after lunch.", care: "Rest", familyTold: true, rid: rid(), doneAt });
    for (const who of ["noel", "sam", "kim"]) expect(JSON.stringify((await as(who).camp("today", {})).todos)).not.toMatch(/medicine|health|nurse/i);
    expect(JSON.stringify([await as("morgan").camp("notices", {}), (await as("morgan").camp("children", {})).children.map((k) => k.updates)])).not.toMatch(/medicine|health|nurse/i);
  });
  it("opens the whole form to the nurse only, and a correction never leaves an answer empty", async () => {
    await expect(as("pat").camp("form", { camperId: "sky" })).rejects.toMatchObject({ status: 403 });
    const nurse = as("noel").camp; const now = { camperId: "sky", allergies: "None", food: "No dairy", limits: "No deep water swimming" }; await expect(nurse("correctForm", { ...now, allergies: " " })).rejects.toThrow(/Write None/);
    await nurse("correctForm", now);
    const whole = await nurse("form", { camperId: "sky" }); expect(whole).toMatchObject({ form: { food: "No dairy" }, corrections: [{ by: "Noel Example" }] });
    expect(whole.form.sections.map((x) => x.title)).toEqual(["Health history", "Parents and backup contacts", "Insurance", "Immunizations", "Agreements"]);
  });
  it("takes an incident about a visitor, and a behavior note only from jobs that write them", async () => {
    await as("pat").camp("incident", { kind: "injury", camperId: null, what: "A visitor tripped on the dock.", done: "Gave first aid", rid: rid(), doneAt });
    await as("pat").camp("behaviorNote", { camperId: "sky", text: "Helped a new camper settle in.", rid: rid(), doneAt });
    await expect(as("kim").camp("behaviorNote", { camperId: "sky", text: "Not a job that writes notes.", rid: rid(), doneAt })).rejects.toMatchObject({ status: 403 });
    await expect(as("morgan").camp("behaviorNote", { camperId: "riley", text: "Not staff at all.", rid: rid(), doneAt })).rejects.toMatchObject({ status: 403 });
  });
  it("shows every incident to the camp director, and anyone else only their own", async () => {
    const send = (who: string, what: string) => as(who).camp("incident", { kind: "safety", camperId: "sky", what, done: "Told the desk", rid: rid(), doneAt });
    await send("pat", "A loose board on the dock."); await send("noel", "The gate was open."); const what = async (who: string) => (await as(who).camp("incidents", {})).reports.map((x) => x.what);
    expect((await what("sam")).slice(0, 2)).toEqual(["The gate was open.", "A loose board on the dock."]); expect(await what("noel")).toEqual(["The gate was open."]); expect(await what("pat")).not.toContain("The gate was open."); expect(await what("kim")).toEqual([]);
    await expect(as("morgan").camp("incidents", {})).rejects.toMatchObject({ status: 403 });
    const todo = async () => (await as("sam").camp("today", {})).todos.find((x) => x.link === "/campers/incident")?.title, fresh = async () => (await as("sam").camp("incidents", {})).reports.filter((x) => !x.read);
    const before = await fresh(); expect(await todo()).toBe(`${before.length} new reports to read`);
    await expect(as("pat").camp("readIncident", { reportId: before[0]!.id })).rejects.toMatchObject({ status: 403 });
    await as("sam").camp("readIncident", { reportId: before[0]!.id }); expect(await fresh()).toHaveLength(before.length - 1); expect((await as("noel").camp("incidents", {})).reports[0]!.read).toBe(true);
  });
  it("alerts the camp director about a report, without a name or details", async () => {
    const bell = async (who: string) => (await as(who).camp("notices", {})).notices.filter((x) => x.link === "/campers/incident"); const had = (await bell("sam")).length;
    await as("pat").camp("incident", { kind: "illness", camperId: "sky", what: "Sky felt dizzy.", done: "Sat down", rid: rid(), doneAt });
    const now = await bell("sam"); expect(now).toHaveLength(had + 1); expect(now[0]).toMatchObject({ text: "A new incident report is ready to read.", read: false }); expect(JSON.stringify(now)).not.toMatch(/sky|dizzy|illness|pat/i); expect(await bell("pat")).toEqual([]);
    await as("sam").camp("incident", { kind: "safety", camperId: null, what: "Wet floor.", done: "Put a sign out", rid: rid(), doneAt }); expect(await bell("sam")).toHaveLength(had + 1);
    const { reports } = await as("sam").camp("incidents", {}); expect(reports[0]!.when).toMatch(/^\w{3}, \w{3} \d+, \d+:\d\d/); for (const x of reports) await as("sam").camp("readIncident", { reportId: x.id });
    expect((await bell("sam")).every((x) => x.read)).toBe(true);
  });
  it("shares a photo only when every child in it has a yes", async () => {
    await expect(as("morgan").camp("setPhotos", { childId: "riley", choice: "yes", version: 0 })).rejects.toMatchObject({ code: "CONFLICT" });
    const seen = (await as("morgan").camp("photos", {})).photos.map((p) => p.id);
    expect(seen).toEqual(["ph1", "ph2"]);
    await as("morgan").camp("setPhotos", { childId: "riley", choice: "no", version: 1 });
    expect((await as("morgan").camp("photos", {})).photos).toEqual([]);
  });
  it("joins the waitlist when a week is full", async () => {
    expect(await as("morgan").camp("signUp", { childId: null, first: "Sample", last: "Child", birthDate: `${new Date().getFullYear() - 12}-12-31`, village: "female", weekId: "jr2", rid: rid() })).toMatchObject({ waitlisted: true });
  });
  it("sends an application to the website, and a grown-up first in a household week", async () => {
    const born = (age: number) => `${new Date().getFullYear() - age}-01-01`, up = { childId: null, first: "Sample", last: "Person", village: "female" as const };
    const go = (age: number, weekId: string) => as("morgan").camp("signUp", { ...up, birthDate: born(age), weekId, rid: rid() });
    await expect(go(16, "lead")).rejects.toMatchObject({ code: "USE_WEBSITE" }); await expect(go(9, "family")).rejects.toThrow(/grown-up/);
    const { childId } = await go(40, "family"); await go(9, "family");
    expect((await as("morgan").camp("children", {})).children.find((k) => k.id === childId)).toMatchObject({ grownUp: true, activityLimit: 0 });
    await expect(as("morgan").camp("chooseActivity", { childId, activityId: "craft", on: true })).rejects.toThrow(/Grown-ups/);
  });
  it("lets staff write to a camper's family, and a family write to the camp director", async () => {
    const start = { threadId: null, body: "Hello", rid: rid() };
    await expect(as("morgan").camp("message", { ...start, childId: null, to: "director" })).rejects.toThrow(/who it is about/);
    await as("morgan").camp("message", { ...start, childId: "riley", to: "director" }); expect((await as("sam").camp("threads", {})).threads[0]).toMatchObject({ to: "director", about: "Riley" });
    await expect(as("pat").camp("message", { ...start, childId: "riley", to: "office" })).rejects.toMatchObject({ status: 403 });
    await as("kim").camp("message", { ...start, childId: "riley", to: "office" }); expect((await as("morgan").camp("threads", {})).threads[0]).toMatchObject({ with: "Camp office", about: "Riley" });
  });
});

describe("the live client", () => {
  it("shows public information to someone with no account in that system", async () => {
    const refused = (status: number) => httpCaller(campContract, { baseUrl: `${root}/camp/v1`, token: async () => { throw new Refusal("You do not have a camp account.", "NO_ACCOUNT", status); }, renew: async () => false });
    expect((await refused(403)("info", {})).weeks.length).toBeGreaterThan(0);
    await expect(refused(403)("children", {})).rejects.toMatchObject({ code: "NO_ACCOUNT" });
    await expect(refused(500)("info", {})).rejects.toMatchObject({ status: 500 });
  });
  it("reads words it does not know yet, and how long to wait", async () => {
    const say = (status: number, body: unknown, headers = {}) => { vi.stubGlobal("fetch", async () => new Response(JSON.stringify(body), { status, headers })); return httpCaller(eventsContract, { baseUrl: "https://x.test", token: async () => "dana", renew: async () => false }); };
    try {
      const me = { id: "d", name: "D", email: "", phone: "", roles: ["director", "somethingNew"], roleText: "", history: [] };
      expect((await say(200, me)("me", {})).roles).toEqual(["director"]);
      await expect(say(429, {}, { "retry-after": "30" })("me", {})).rejects.toMatchObject({ code: "RATE_LIMITED", retryAfter: 30 });
    } finally { vi.unstubAllGlobals(); }
    expect(waitFor("nonsense")).toBe(0); expect(waitFor("999999")).toBe(3600); expect(waitFor(new Date(60_000).toUTCString(), 0)).toBe(60);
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
