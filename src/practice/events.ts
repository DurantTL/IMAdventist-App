import { clubSignUps, eventsContract, reactions, topics, type EventsContract } from "@/contract/events";
import type { Handlers } from "@/contract/core";
import { people, personById } from "./accounts";
import { alertTo, newId, no, PracticeSystem, takeBack, type Done, type Notice } from "./system";

const H = 3_600_000, D = 24 * H;
type Topic = (typeof topics)[number];
type Reaction = (typeof reactions)[number];
type Mark = "none" | "here" | "done";

const others: Record<string, string> = { lee: "Lee Sample", chris: "Chris Placeholder", casey: "Casey Brooks", drew: "Drew Example" };
const nameOf = (id: string) => personById(id)?.name ?? others[id] ?? "Someone";
const author = (id: string) => ({ name: nameOf(id) });
/** Posts on one page of a community. */
const POSTS = 10;

function friday(daysAhead: number) {
  const d = new Date(Date.now() + daysAhead * D);
  d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7));
  d.setHours(19, 0, 0, 0);
  return d.getTime();
}
const sample = (id: string, to: string, text: string, hoursAgo: number, link: string): Notice => ({ id, to, text, at: Date.now() - hoursAgo * H, read: false, link, about: id });
const party = (id: string, eventId: string, by: string, label: string, names: string[], lodging: string, each: number, paid = true, billed = "") => ({
  id, eventId, by, label, lodging, billed, status: "confirmed" as (typeof clubSignUps)[number], totalCents: names.length * each, paidCents: paid ? names.length * each : 0,
  people: names.map((name, i) => ({ id: `${id}-${i + 1}`, name, pass: `IMA:${id}-${i + 1}`, checkedInAt: null as string | null, undoneAt: 0, seeDesk: name === "Dee S." })),
});
const msg = (by: string, body: string, hoursAgo: number, more: Partial<Msg> = {}): Msg => ({ id: newId("m"), by, body, at: Date.now() - hoursAgo * H, deleted: false, hidden: false, pinned: false, replyTo: null, reacts: [], reports: [], ...more });
/** Enough older messages to need more than one page, starting ten weeks ago. */
const earlier = () => [msg("taylor", "Welcome to the Directors lounge. Ask anything here.", 70 * 24), ...Array.from({ length: 69 }, (_, i) => {
  const [by, body] = ([["lee", "What are you doing for the opening game this week?"], ["dana", "We tried a relay with neckerchiefs. The younger ones loved it."], ["taylor", "Reminder: ask your staff to check their training dates."], ["lee", "Our knot boards are free to borrow."], ["dana", "Thank you! We could use two of them."], ["skyler", "Praying for all of your clubs this week."]] as const)[i % 6]!;
  return msg(by, body, (69 - i) * 24 + 12);
})];
type Msg = { id: string; by: string; body: string; at: number; deleted: boolean; hidden: boolean; pinned: boolean; replyTo: string | null; reacts: { by: string; key: Reaction }[]; reports: { id: string; by: string; reason: string; open: boolean }[] };
type Grp = { id: string; name: string; description: string; members: Record<string, { admin: boolean; notify: "ALL" | "ANNOUNCEMENTS" | "OFF"; readOnly?: boolean; readAt: number }>; announcementsOnly: boolean; minors: boolean; openTo: string[]; asked: string[]; messages: Msg[] };
type PostRow = { id: string; eventId: string; by: string; body: string; topic: Topic; at: number; pinned: boolean; edited: boolean; amens: string[]; parentId: string | null; hidden: boolean; deleted: boolean; reports: { id: string; by: string; reason: string; open: boolean }[] };

const makePost = (by: string, eventId: string, topic: Topic, body: string, hoursAgo: number, more: Partial<PostRow> = {}): PostRow => ({ id: newId("p"), eventId, by, body, topic, at: Date.now() - hoursAgo * H, pinned: false, edited: false, amens: [], parentId: null, hidden: false, deleted: false, reports: [], ...more });

export function seedEvents() {
  const ev = (id: string, name: string, place: string, start: number, days: number, image: string, summary: string, priceText: string, each: number, registration: "open" | "soon" | "waitlist", lodging: [string, string, number | null][], schedule: [string, string, string, string][], pages: [string, string][]) => ({
    id, name, place, startsAt: new Date(start).toISOString(), endsAt: new Date(start + days * D).toISOString(), timezone: "America/Chicago", image, summary, priceText, each, registration, registerHere: id === "honors", paused: false, communityOpen: true,
    lodging: lodging.map(([lid, label, left]) => ({ id: lid, label, left })),
    schedule: schedule.map(([day, time, title, where], i) => ({ id: `${id}-s${i}`, day, time, title, place: where })),
    pages: pages.map(([title, body], i) => ({ id: `${id}-p${i}`, title, blocks: body.split("\n").map((line) => (line.startsWith("- ") ? { type: "list" as const, items: line.slice(2).split("; ") } : { type: "text" as const, text: line })) })), webUrl: "https://example.org/events/" + id,
  });
  const rooms: [string, string, number | null][] = [["none", "No lodging", null], ["dorm", "Dorm room", 14], ["tent", "Tent site", 22], ["rv", "RV site", 3]];
  const events = [
    ev("honors", "Honors Weekend", "Camp Heritage", friday(12), 2, "campfire", "Honor classes, worship and campfire for clubs and families.", "$25 a person", 2500, "open", rooms,
      [["Friday", "7:00 PM", "Opening worship", "Chapel"], ["Friday", "8:30 PM", "Campfire", "Lakeside"], ["Sabbath", "9:30 AM", "Sabbath school", "Chapel"], ["Sabbath", "11:00 AM", "Worship service", "Chapel"], ["Sabbath", "2:30 PM", "Honor classes", "Trailhead"], ["Sunday", "9:00 AM", "Honor classes", "Pavilion"], ["Sunday", "11:30 AM", "Closing", "Flag circle"]],
      [["What to bring", "Pack for cool nights.\n- Bible; Water bottle; Bedding; Closed-toe shoes; Jacket"], ["Getting here", "Camp Heritage. Follow the signs to the welcome table."], ["Meals", "Breakfast is at 8:00 AM and supper is at 5:30 PM in the dining hall."]]),
    ev("womens", "Women’s Retreat", "Camp Heritage", friday(96), 2, "nature", "A quiet weekend to rest and pray.", "$60 a person", 6000, "waitlist", rooms,
      [["Friday", "7:00 PM", "Welcome", "Lodge"], ["Sabbath", "10:00 AM", "Worship", "Chapel"], ["Sunday", "9:00 AM", "Prayer walk", "Trail"]], [["What to bring", "Bible, journal, bedding and walking shoes."]]),
    ev("campmeeting", "Camp Meeting", "Sunnydale campus", friday(172), 7, "tower", "A week of worship, seminars and family programs.", "Free to attend", 0, "soon", [["none", "No lodging", null]],
      [["Friday", "7:00 PM", "Evening meeting", "Main tent"], ["Sabbath", "9:30 AM", "Sabbath school", "By age group"], ["Sabbath", "11:00 AM", "Worship", "Main tent"], ["Sunday", "9:00 AM", "Seminars", "Classrooms"]], [["Parking", "Park behind the gym. Volunteers will point the way."]]),
  ];
  const otherClub = (id: string, town: string, kind: "pathfinder" | "adventurer", director: string, names: string[], reports: "behind" | "submitted" | "reviewed", church = `${town} church`) => {
    const levels = kind === "pathfinder" ? ["Friend", "Companion", "Explorer", "Ranger"] : ["Little Lamb", "Busy Bee", "Sunbeam", "Builder"];
    return { id, name: `${town} ${kind === "pathfinder" ? "Pathfinders" : "Adventurers"}`, church, kind, director, reports, members: [...names.map((name, i) => kid(`${id}-${i}`, name, levels[i % 4]!, true)), { ...kid(`${id}-staff`, nameOf(director), "", true), staff: true }], signups: [], meetings: [] as ReturnType<typeof meeting>[], record: { month: "this month", status: "started" as "started" | "sent" } };
  };
  const kid = (id: string, name: string, level: string, slip: boolean) => ({ id, name, level, slip, staff: false });
  const meeting = (id: string, title: string, present: string[]) => ({ id, title, version: "1", present });
  const member = (admin = false, readOnly = false) => ({ admin, notify: "ALL" as const, readOnly, readAt: Date.now() - 12 * H });
  const groups: Grp[] = [
    { id: "lounge", name: "Directors lounge", description: "Club directors and youth staff", announcementsOnly: false, minors: false, openTo: ["director", "staff", "areaCoordinator", "youthAdmin", "clubsAdmin"], asked: [], members: { dana: member(), taylor: member(true), skyler: member() },
      messages: [...earlier(), msg("taylor", "Monthly Records for this month can be sent in now.", 30, { pinned: true }), msg("lee", "Does anyone have a spare canopy for Honors Weekend?", 3)] },
    { id: "tlt", name: "TLT team", description: "Teens with screened adults. Parents can read.", announcementsOnly: false, minors: true, openTo: ["director"], asked: [], members: { jo: member(), dana: member(true), morgan: member(false, true) },
      messages: [msg("dana", "Flag duty is at 7:15 on Sabbath.", 20), msg("chris", "Dress uniform, please.", 19), msg("jo", "Can I bring the drum?", 2)] },
    { id: "riverton", name: "Riverton families", description: "Parents and club leaders", announcementsOnly: false, minors: false, openTo: ["parent"], asked: [], members: { dana: member(true), morgan: member() },
      messages: [msg("dana", "We leave the church at 4:00 on Friday. Please sign the permission slip before then.", 4)] },
    { id: "campstaff", name: "Camp staff", description: "This summer’s team", announcementsOnly: false, minors: false, openTo: [], asked: [], members: { sam: member(true), skyler: member(true), noel: member(), pat: member(), kim: member() },
      messages: [msg("pat", "Cabin 4 needs one more flashlight.", 6), msg("sam", "Flag raising is at 7:30. See everyone there.", 5)] },
    { id: "office", name: "Conference office", description: "Employees only", announcementsOnly: true, minors: false, openTo: ["staff"], asked: [], members: { taylor: member(true) }, messages: [msg("drew", "Receipts are due Thursday.", 8)] },
    { id: "teachers", name: "Honor teachers", description: "Teachers for Honors Weekend", announcementsOnly: false, minors: false, openTo: ["teacher", "director"], asked: ["dana"], members: { alex: member(), taylor: member(true) }, messages: [msg("taylor", "Class kits are on the back table in the pavilion.", 26)] },
  ];
  const slip = (id: string, title: string, due: string, signed = false) => ({ id, title, due, signedAt: signed ? new Date(Date.now() - 3 * D).toISOString() : null, signedBy: signed ? "Morgan Reed" : "" });
  return {
    done: [] as Done,
    events,
    registrations: [
      party("R-1042", "honors", "dana", "Riverton Pathfinders", ["Riley R.", "Quinn T.", "Rowan B.", "Emerson L.", "Harper V.", "Dana Sample"], "Dorm room", 2500, true, "Riverton church is billed"),
      // One club waits for an answer and one is on the waitlist, so each kind of sign-up shows on the Clubs pages.
      { ...party("R-1043", "honors", "lee", "Cedar Hill Pathfinders", ["Ari P.", "Bo L.", "Cam R.", "Dee S.", "Lee Sample"], "Tent site", 2500, false), status: "submitted" as const },
      { ...party("R-1046", "honors", "chris", "Maple Hollow Pathfinders", ["Fern A.", "Gray H.", "Indy C."], "Tent site", 2500, false), status: "waitlisted" as const },
      party("R-1044", "honors", "casey", "Casey Brooks", ["Casey Brooks"], "No lodging", 2500),
      party("R-1045", "honors", "alex", "Alex Placeholder", ["Alex Placeholder"], "Dorm room", 0),
    ],
    posts: [
      makePost("taylor", "honors", "GENERAL", "Welcome! Check-in opens Friday at 4:00 PM at the welcome table.", 26, { pinned: true, amens: ["dana"] }),
      makePost("dana", "honors", "RIDES", "Riverton has two open seats if anyone needs a ride from town.", 5),
      makePost("casey", "honors", "PRAYER", "Please pray for safe roads on Friday. Several of us are driving after dark.", 9, { amens: ["dana", "alex"] }),
      makePost("lee", "honors", "QUESTIONS", "Is there a place to plug in a cooler near the tent sites?", 14, { edited: true }),
      ...([["alex", "GENERAL", "The knot tying class has room for a few more."], ["casey", "QUESTIONS", "What time does the dining hall open on Sabbath?"], ["taylor", "GENERAL", "Class lists are posted by the chapel door."], ["lee", "RIDES", "Cedar Hill leaves at 3:30 on Friday."], ["dana", "PRAYER", "Please pray for our first-time campers."], ["alex", "QUESTIONS", "Does anyone have extra rope?"], ["casey", "GENERAL", "I am bringing a guitar for campfire."], ["lee", "GENERAL", "This will be our club’s first Honors Weekend."]] as const).map(([by, topic, body], i) => makePost(by, "honors", topic, body, 30 + i * 9)),
    ] as PostRow[],
    conduct: { taylor: 1, dana: 1 } as Record<string, number>,
    groups, agreements: { taylor: 1, dana: 1, sam: 1, skyler: 1, noel: 1, pat: 1, kim: 1 } as Record<string, number>,
    blocks: {} as Record<string, string[]>,
    told: [] as { id: string; to: string; group: string; text: string; appeal: string }[],
    phones: { morgan: "(515) 555-0100", dana: "(515) 555-0101" } as Record<string, string>,
    notices: [
      sample("n1", "morgan", "A permission slip is needed before Honors Weekend.", 4, "/family"),
      sample("n2", "dana", "A parent asked to join a child to your club.", 7, "/club"),
      sample("n3", "taylor", "Someone asked to join a group.", 1, "/office/review"),
      sample("n4", "sam", "Campers arrive today from 2:00 PM.", 2, "/arrive"),
      sample("n5", "jo", "Your honor classes for Honors Weekend are ready.", 9, "/classes"),
      sample("n6", "alex", "Your class lists are ready.", 9, "/classes"),
      // A report is sent on the website. The alert names no club, because the club pages need a second step.
      ...["jamie", "reese", "blair", "skyler"].map((to, i) => sample(`n${7 + i}`, to, "There is something new from a club you look after.", 5, "/clubs")),
    ] as Notice[],
    clubs: [
      { id: "riverton-p", name: "Riverton Pathfinders", church: "Riverton church", kind: "pathfinder" as const, director: "dana", reports: "submitted" as "behind" | "submitted" | "reviewed",
        members: [kid("riley", "Riley R.", "Friend", false), kid("avery", "Avery K.", "Companion", false), kid("quinn", "Quinn T.", "Explorer", true), kid("rowan", "Rowan B.", "Companion", true), kid("emerson", "Emerson L.", "Ranger", true), kid("harper", "Harper V.", "Friend", false), kid("sky", "Sky M.", "Voyager", true), kid("finley", "Finley D.", "Friend", true)],
        signups: [{ id: "su1", child: "Casey M.", level: "Friend", by: "Pat Moreno", relation: "Parent", version: 1 }], meetings: [meeting("mt1", "Club meeting", ["riley", "avery", "rowan", "emerson", "harper", "finley"])], record: { month: "this month", status: "started" as "started" | "sent" } },
      { id: "riverton-a", name: "Riverton Adventurers", church: "Riverton church", kind: "adventurer" as const, director: "dana", reports: "submitted" as "behind" | "submitted" | "reviewed",
        members: [kid("jordan", "Jordan R.", "Busy Bee", true), kid("nova", "Nova P.", "Eager Beaver", false), kid("ellis", "Ellis W.", "Sunbeam", true), kid("remy", "Remy S.", "Little Lamb", true), kid("kit", "Kit A.", "Builder", true)],
        signups: [] as { id: string; child: string; level: string; by: string; relation: string; version: number }[], meetings: [meeting("mt2", "Adventurer meeting", ["jordan", "nova", "ellis", "kit"]), meeting("mt3", "Parade practice", [])], record: { month: "this month", status: "started" as "started" | "sent" } },
      otherClub("cedar-p", "Cedar Hill", "pathfinder", "lee", ["Ari P.", "Bo L.", "Cam R.", "Dee S.", "Eli N."], "reviewed"),
      otherClub("maple-p", "Maple Hollow", "pathfinder", "chris", ["Fern A.", "Gray H.", "Indy C.", "Jules W."], "behind"),
      otherClub("prairie-a", "Prairie Lane", "adventurer", "casey", ["Lane B.", "Micah F.", "Noa G."], "submitted", ""),
      otherClub("oak-a", "Oak Bend", "adventurer", "drew", ["Oakley J.", "Perry V.", "Rain T.", "Shay K."], "behind"),
    ],
    clubViews: [] as { by: string; startedAt: number; until: number; stoppedAt: number }[],
    children: [
      { id: "riley", of: "morgan", name: "Riley", clubName: "Riverton Pathfinders", level: "Friend", requirementsDone: 14, requirements: 22, honors: ["Knot Tying", "Birds"],
        slips: [slip("slip-honors", "Honors Weekend permission", "Before Honors Weekend"), slip("slip-ride", "Ride permission", "Before Honors Weekend")],
        next: [{ id: "a", title: "Club meeting", when: "Wednesday, 6:30 PM" }, { id: "b", title: "Honors Weekend", when: "In two weeks" }] },
      { id: "jordan", of: "morgan", name: "Jordan", clubName: "Riverton Adventurers", level: "Busy Bee", requirementsDone: 9, requirements: 15, honors: ["Friend of Animals"], slips: [slip("slip-jordan", "Year permission", "Done", true)], next: [{ id: "c", title: "Adventurer meeting", when: "Sabbath, 2:30 PM" }] },
      { id: "jo-record", of: "jo", name: "Jo", clubName: "Riverton Pathfinders", level: "TLT, year 2", requirementsDone: 11, requirements: 18, honors: ["Drilling and Marching", "Camping Skills I", "First Aid"], slips: [], next: [{ id: "d", title: "Flag duty", when: "Sabbath, 7:15 AM" }] },
    ],
    classes: [
      { id: "c1", teacher: "alex", name: "Knot Tying", eventName: "Honors Weekend", when: "Sabbath, 2:30 PM", place: "Pavilion", seats: 8, marking: "open" as "open" | "locked", students: [["riley", "Riley R.", "Riverton"], ["quinn", "Quinn T.", "Riverton"], ["ari", "Ari P.", "Cedar Hill"], ["bo", "Bo L.", "Cedar Hill"]].map(([id, name, club]) => ({ id: id!, name: name!, club: club!, mark: (id === "bo" ? "done" : "none") as Mark, locked: id === "bo" })) },
      { id: "c2", teacher: "alex", name: "Camping Skills I", eventName: "Honors Weekend", when: "Sunday, 9:00 AM", place: "Lakeside", seats: 10, marking: "open" as "open" | "locked", students: [["jo", "Jo S.", "Riverton"], ["rowan", "Rowan B.", "Riverton"], ["cam", "Cam R.", "Cedar Hill"]].map(([id, name, club]) => ({ id: id!, name: name!, club: club!, mark: (id === "bo" ? "done" : "none") as Mark, locked: id === "bo" })) },
    ],
  };
}
export type EventsDb = ReturnType<typeof seedEvents>;

const AGREEMENT = ["I will be kind and respectful, and follow God’s laws and the laws of civil government.", "I will keep my screening and training up to date.", "I will not contact a minor through these groups without their director or at least three people in the conversation.", "The conference approves each member and may end access at any time."].join("\n");
const CONDUCT = "Be kind, protect privacy, and keep posts about the event. Do not share another person’s personal details. Event staff may take down a post.";
const CONDUCT_VERSION = 1;
/** Messages in one page of a chat. */
const PAGE = 30;
const CLUB_EVENT = "honors";
const ok = { ok: true as const };

function handlers(db: EventsDb): Handlers<EventsContract> {
  const who = (id: string | null) => personById(id) ?? no("Sign in first.", "SIGN_IN_REQUIRED", 401);
  const need = (id: string | null, role: string) => { const p = who(id); if (!p.roles.includes(role as never)) no("Your account can’t open this.", "NOT_ALLOWED", 403); return p; };
  const blocked = (id: string | null) => db.blocks[id ?? ""] ?? [];
  const event = (id: string) => db.events.find((e) => e.id === id) ?? no("That event was not found.", "NOT_FOUND", 404);
  const mineIn = (id: string | null, eventId: string) => db.registrations.find((r) => r.eventId === eventId && r.by === id && r.status === "confirmed") ?? null;
  const card = (e: EventsDb["events"][number], id: string | null) => ({ ...e, myRegistrationId: mineIn(id, e.id)?.id ?? null });
  const reg = (r: EventsDb["registrations"][number]) => { const e = event(r.eventId); return { ...r, status: r.status === "draft" ? "other" as const : r.status, ...(r.billed ? { totalCents: null, paidCents: null } : {}), payText: r.billed, eventName: e.name, startsAt: e.startsAt, endsAt: e.endsAt, place: e.place }; };
  // An event community is for adults who are going, and event staff.
  const spaces = (id: string | null) => { const p = who(id); return p.adult ? db.events.filter((e) => mineIn(id, e.id) || p.roles.includes("staff")) : []; };
  const space = (id: string | null, eventId: string) => spaces(id).find((e) => e.id === eventId) ?? no("This community is for people going to the event.", "NOT_ALLOWED", 403);
  const group = (id: string | null, groupId: string) => { const g = db.groups.find((x) => x.id === groupId); const m = g?.members[id ?? ""]; if (!g || !m) return no("You are not in this group.", "NOT_ALLOWED", 403); return { g, m }; };
  const agreed = (id: string | null) => { if (!db.agreements[id ?? ""]) no("Accept the chat agreement first.", "AGREEMENT_REQUIRED", 409); };
  const message = (g: Grp, id: string) => g.messages.find((m) => m.id === id) ?? no("That message was not found.", "NOT_FOUND", 404);
  const post = (id: string | null, eventId: string, postId: string) => { const p = db.posts.find((x) => x.id === postId && x.eventId === eventId && !x.deleted && !x.hidden) ?? no("That post was not found.", "NOT_FOUND", 404); space(id, p.eventId); return p; };
  const enough = (g: Grp) => !g.minors || Object.values(g.members).filter((m) => !m.readOnly).length + Object.keys(others).filter((o) => g.messages.some((x) => x.by === o)).length >= 3;
  const summary = (g: Grp, id: string) => {
    const seen = g.messages.filter((m) => !blocked(id).includes(m.by)); const last = seen.at(-1); const m = g.members[id]!;
    return { id: g.id, name: g.name, description: g.description, needsParent: false, unread: seen.filter((x) => x.by !== id && x.at > m.readAt).length, muted: m.notify === "OFF", closed: false, lastAt: last ? new Date(last.at).toISOString() : null, preview: last ? `${nameOf(last.by)}: ${last.deleted ? "Message deleted" : last.hidden ? "Message removed" : last.body.length > 80 ? `${last.body.slice(0, 79).trimEnd()}…` : last.body}` : "No messages yet" };
  };
  const club = (id: string | null, clubId: string) => { need(id, "director"); return db.clubs.find((c) => c.id === clubId && c.director === id) ?? no("That club was not found.", "NOT_FOUND", 404); };
  const packet = (c: EventsDb["clubs"][number]) => (c.kind === "pathfinder" ? { eventId: "honors", eventName: "Honors Weekend", ready: c.members.filter((m) => m.slip).length, total: c.members.length } : null);
  const looksAfterAll = (id: string | null) => who(id).roles.some((r) => r === "youthAdmin" || r === "clubsAdmin");
  // A youth admin starts a two-hour view first, and each one is kept on record. A clubs administrator has every club anyway.
  const needsView = (id: string | null) => { const { roles } = who(id); return roles.includes("youthAdmin") && !roles.includes("clubsAdmin"); };
  const runningView = (id: string | null) => db.clubViews.find((v) => v.by === who(id).id && !v.stoppedAt && v.until > Date.now());
  const clubView = (id: string | null) => { const v = needsView(id) ? runningView(id) : undefined; return { needed: needsView(id), until: v ? new Date(v.until).toISOString() : null }; };
  const areaClubs = (id: string | null) => {
    const p = who(id);
    if (!looksAfterAll(id) && !p.roles.includes("areaCoordinator")) no("Your account can’t open this.", "NOT_ALLOWED", 403);
    if (needsView(id) && !runningView(id)) no("Start your club view first.", "CLUB_VIEW_REQUIRED", 403);
    return db.clubs.filter((c) => looksAfterAll(id) || p.ministries?.includes(c.kind));
  };
  // This month is not due yet. Each month's report is due on the 10th of the next one.
  const months = (c: EventsDb["clubs"][number], seesReviewed: boolean) => {
    const now = new Date(), firstDue = now.getDate() > 10 ? 1 : 2;
    return [0, 1, 2].map((back) => {
      const d = new Date(now.getFullYear(), now.getMonth() - back, 1), open = c.reports === "behind" && back <= firstDue;
      const status = back === 0 ? "not due yet" as const : open ? "not submitted" as const : c.reports === "reviewed" && seesReviewed ? "reviewed" as const : "submitted" as const;
      return { month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, report: c.kind === "pathfinder" ? "Monthly Record" : "Adventurer report", status, pastDue: open && back >= firstDue };
    });
  };
  const areaView = (c: EventsDb["clubs"][number], id: string | null) => {
    const e = c.kind === "pathfinder" ? event(CLUB_EVENT) : null;
    const teams = db.registrations.filter((r) => r.eventId === e?.id && r.label === c.name);
    const going = teams.filter((r) => r.status === "confirmed" || r.status === "submitted").reduce((n, r) => n + r.people.length, 0);
    const status = clubSignUps.find((x) => teams.some((r) => r.status === x)) ?? ("not registered" as const);
    return { id: c.id, name: c.name, church: c.church, kind: c.kind, members: c.members.length, months: months(c, who(id).roles.includes("clubsAdmin")), next: e && { eventId: e.id, name: e.name, startsAt: e.startsAt, status, going } };
  };
  // Staff work every event. A youth admin works events at Camp Heritage, and a clubs administrator works club events.
  const desks = (id: string | null) => { const { roles } = who(id); return db.events.filter((e) => Date.parse(e.endsAt) + D > Date.now()).filter((e) => roles.includes("staff") || (roles.includes("youthAdmin") && e.place === "Camp Heritage") || (roles.includes("clubsAdmin") && e.id === CLUB_EVENT)); };
  const needDesk = (id: string | null, eventId: string) => { if (!desks(id).some((e) => e.id === eventId)) no("Your account can’t open this.", "NOT_ALLOWED", 403); };
  const tell = (from: string | null, to: string[], text: string, link: string, about?: string) => alertTo(db.notices, from, to, text, link, about);
  const office = () => people.filter((p) => p.roles.includes("staff")).map((p) => p.id);
  const deskStaff = (eventId: string) => people.filter((p) => desks(p.id).some((e) => e.id === eventId)).map((p) => p.id);
  /** Members who want to hear about what this person did in a group. `Admins only` leaves out everyone else's messages. */
  const listening = (g: Grp, by: string) => Object.entries(g.members).filter(([id, m]) => !blocked(id).includes(by) && (m.notify === "ALL" || (m.notify === "ANNOUNCEMENTS" && !!g.members[by]?.admin))).map(([id]) => id);
  const reports = () => [
    ...db.posts.flatMap((p) => p.reports.filter((r) => r.open).map((r) => ({ id: r.id, where: event(p.eventId).name, author: nameOf(p.by), by: p.by, group: "", body: p.body, reason: r.reason, at: new Date(p.at).toISOString(), deletedByAuthor: p.deleted, row: p as { hidden: boolean; reports: typeof p.reports } }))),
    ...db.groups.flatMap((g) => g.messages.flatMap((m) => m.reports.filter((r) => r.open).map((r) => ({ id: r.id, where: g.name, author: nameOf(m.by), by: m.by, group: g.name, body: m.body, reason: r.reason, at: new Date(m.at).toISOString(), deletedByAuthor: m.deleted, row: m as { hidden: boolean; reports: typeof m.reports } })))),
  ];
  const requests = () => db.groups.flatMap((g) => g.asked.map((a) => ({ id: `${g.id}:${a}`, name: nameOf(a), group: g.name, role: personById(a)?.text ?? "Club leader" })));

  return {
    me: (id) => { const p = who(id); return { id: p.id, name: p.name, phone: db.phones[p.id] ?? "", email: `${p.id}@example.org`, roles: p.roles, roleText: p.text, history: [{ id: "h1", title: "Fall Camporee", when: "October" }, { id: "h2", title: "Camp Meeting", when: "June" }] }; },
    saveMe: (id, v) => { db.phones[who(id).id] = v.phone; return ok; },
    deleteAccount: (id) => { who(id); return { ok: true, doneBy: new Date(Date.now() + 30 * D).toISOString() }; },
    home: (id) => {
      const p = who(id); const todos: { id: string; title: string; detail: string; action: string; icon: string; link: string }[] = [];
      const add = (title: string, detail: string, action: string, icon: string, link: string) => todos.push({ id: `t${todos.length}`, title, detail, action, icon, link });
      for (const c of db.children.filter((k) => k.of === p.id)) for (const s of c.slips) if (!s.signedAt) add(`Sign ${c.name}’s ${s.title.toLowerCase()}`, s.due, "Read and sign", "doc", `web:slip:${s.id}`);
      if (p.roles.includes("director")) for (const c of db.clubs.filter((x) => x.director === p.id)) {
        if (c.signups.length) add(c.signups.length === 1 ? "1 child wants to join your club" : `${c.signups.length} children want to join your club`, c.name, "Look at the sign-up", "users", "/club");
        if (c.record.status !== "sent") add("Send this month’s record", c.name, "Open the record", "doc", "web:club:reports");
      }
      if (p.roles.includes("staff")) { const n = reports().length + requests().length; if (n) add(`${n} waiting for review`, "Group requests and reported posts", "Open the list", "shield", "/office/review"); }
      if (p.roles.includes("teacher")) add("See who is in your class", "Honors Weekend", "Open my classes", "star", "/classes");
      if (p.roles.includes("music")) add("Register your school for Music Festival", "You can paste your list from a spreadsheet", "Start on the website", "music", "web:music");
      if (p.adult && !p.camp && !mineIn(p.id, "honors")) add("Register for Honors Weekend", "Camp Heritage", "Register", "events", "/events/honors/register");
      return { greeting: `Hi, ${p.name.split(" ")[0]}`, todos };
    },
    events: (id, { q }) => ({ events: db.events.filter((e) => !q || `${e.name} ${e.place}`.toLowerCase().includes(q.toLowerCase())).map((e) => card(e, id)) }),
    event: (id, { eventId }) => card(event(eventId), id) as ReturnType<Handlers<EventsContract>["event"]>,
    registrations: (id) => ({ registrations: db.registrations.filter((r) => r.by === id).map(reg) }),
    register: (id, v) => {
      const p = who(id); const e = event(v.eventId);
      if (!p.adult) no("Ask a parent or your club director to register you.", "NOT_ALLOWED", 403);
      if (!e.registerHere) no("Sign up for this event on the website.", "USE_WEBSITE", 409);
      if (e.registration !== "open") no("Registration is not open yet.");
      if (mineIn(id, e.id)) no("You are already registered. Open your passes to see everyone.");
      const room = e.lodging.find((l) => l.id === (v.lodgingId ?? "none")) ?? no("Choose lodging from the list.");
      const r = { ...party(`R-${1100 + db.registrations.length}`, e.id, p.id, v.people.length > 1 ? `${p.name} and family` : p.name, v.people.map((x) => `${x.first} ${x.last}`), room.label, e.each, e.each === 0) };
      db.registrations.push(r);
      tell(null, [p.id], `You’re registered for ${e.name}. Your community is open.`, `/events/${e.id}`);
      tell(p.id, deskStaff(e.id), `New sign-ups for ${e.name}.`, `/office/desk/${e.id}`);
      return reg(r);
    },
    webLink: (id, { to }) => { who(id); if (!/^(pay|register|slip|requests|club|music|records|area:records|area:club|youth)(:|$)/.test(to)) no("That page was not found.", "NOT_FOUND", 404); return { url: `https://example.org/practice?to=${encodeURIComponent(to)}`, expiresAt: new Date(Date.now() + 60_000).toISOString() }; },

    feed: (id, { eventId, topic, before }) => {
      const mine = spaces(id); const p = who(id);
      const known = db.posts.filter((x) => !blocked(id).includes(x.by)), gone = (x: PostRow) => x.deleted || x.hidden;
      // A removed post stays, without its words, while someone's answer to it is still there.
      const live = known.filter((x) => !gone(x) || known.some((r) => r.parentId === x.id && !gone(r)));
      const view = (x: PostRow) => ({ id: x.id, author: author(x.by), isOwn: x.by === p.id, body: gone(x) ? "" : x.body, createdAt: new Date(x.at).toISOString(), state: x.deleted ? "deleted" as const : x.hidden ? "hidden" as const : "shown" as const, edited: x.edited });
      const all = live.filter((x) => !x.parentId && mine.some((e) => e.id === x.eventId) && (!eventId || x.eventId === eventId) && (!topic || x.topic === topic)).sort((a, b) => b.at - a.at);
      const rest = all.filter((x) => !x.pinned), from = before ? rest.findIndex((x) => x.id === before) + 1 : 0, page = rest.slice(from, from + POSTS);
      return {
        spaces: mine.map((e) => ({ eventId: e.id, name: e.name, closesAt: new Date(Date.parse(e.endsAt) + 30 * D).toISOString(), paused: e.paused, conduct: CONDUCT, conductVersion: CONDUCT_VERSION, accepted: db.conduct[p.id] === CONDUCT_VERSION })),
        olderThan: from + POSTS < rest.length ? page.at(-1)!.id : null,
        posts: [...(before ? [] : all.filter((x) => x.pinned)), ...page]
          .map((x) => ({ ...view(x), eventId: x.eventId, eventName: event(x.eventId).name, topic: x.topic, pinned: x.pinned, amens: x.amens.length, amen: x.amens.includes(p.id), reported: x.reports.some((r) => r.by === p.id), canReply: !gone(x) && !event(x.eventId).paused, replies: live.filter((r) => r.parentId === x.id).sort((a, b) => a.at - b.at).map(view) })),
      };
    },
    acceptConduct: (id, { eventId, version }) => { space(id, eventId); if (version !== CONDUCT_VERSION) no("The community rules have changed. Read them again.", "CONFLICT", 409); db.conduct[id!] = version; return ok; },
    post: (id, v) => {
      if (space(id, v.eventId).paused) no("New posts are paused right now. You can still read.");
      if (db.conduct[id!] !== CONDUCT_VERSION) no("Accept the community rules first.", "CONDUCT_REQUIRED", 409);
      const first = v.parentId ? post(id, v.eventId, v.parentId) : null, name = event(v.eventId).name;
      db.posts.push(makePost(id!, v.eventId, v.topic, v.body, 0, { parentId: v.parentId }));
      if (first && !blocked(first.by).includes(id!)) tell(id, [first.by], `Someone answered your post in ${name}.`, "/community", `answer:${first.id}`);
      // A new post from event staff is news for everyone going. Other posts wait in the community.
      if (!first && who(id).roles.includes("staff")) tell(id, people.filter((p) => spaces(p.id).some((e) => e.id === v.eventId) && !blocked(p.id).includes(id!)).map((p) => p.id), `New post from event staff in ${name}.`, "/community", `staff-post:${v.eventId}`);
      return ok;
    },
    amen: (id, { eventId, postId, on }) => { const p = post(id, eventId, postId); p.amens = [...p.amens.filter((a) => a !== id), ...(on ? [id!] : [])]; return ok; },
    deletePost: (id, { eventId, postId }) => { const p = post(id, eventId, postId); if (p.by !== id) no("You can only delete your own post.", "NOT_ALLOWED", 403); p.deleted = true; if (!p.reports.some((r) => r.open)) p.body = ""; return ok; },
    reportPost: (id, { eventId, postId, reason }) => { const p = post(id, eventId, postId); if (!p.reports.some((r) => r.by === id && r.open)) { p.reports.push({ id: newId("r"), by: id!, reason, open: true }); tell(id, office().filter((x) => x !== p.by), "Something was reported and needs a look.", "/office/review"); } return ok; },

    groups: (id) => { const p = who(id); return {
      groups: db.groups.filter((g) => g.members[p.id]).map((g) => summary(g, p.id)).sort((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? "")),
      open: p.adult ? db.groups.filter((g) => !g.members[p.id] && g.openTo.some((r) => p.roles.includes(r as never))).map((g) => ({ id: g.id, name: g.name, description: g.description, requested: g.asked.includes(p.id) })) : [],
      agreement: { version: 1, body: AGREEMENT, accepted: !!db.agreements[p.id] },
      notices: db.told.filter((x) => x.to === p.id).map(({ to: _to, ...x }) => x),
    }; },
    acceptAgreement: (id, { version }) => { db.agreements[who(id).id] = version; return ok; },
    askToJoin: (id, { groupId }) => { const p = who(id); agreed(id); const g = db.groups.find((x) => x.id === groupId && x.openTo.some((r) => p.roles.includes(r as never))) ?? no("That group was not found.", "NOT_FOUND", 404); if (!g.asked.includes(p.id)) { g.asked.push(p.id); tell(id, office(), "Someone asked to join a group.", "/office/review"); } return ok; },
    conversation: (id, { groupId, before }) => {
      const { g, m } = group(id, groupId); agreed(id); const waiting = !enough(g);
      const end = before ? g.messages.indexOf(message(g, before)) : g.messages.length;
      const mayShow = (x: Msg) => !blocked(id).includes(x.by), seen = g.messages.slice(0, end).filter(mayShow), page = seen.slice(-PAGE);
      const show = (x: Msg) => {
        const state = x.deleted ? "deleted" as const : x.hidden ? "hidden" as const : "shown" as const; const q = x.replyTo ? g.messages.find((y) => y.id === x.replyTo) : null;
        return { id: x.id, author: author(x.by), isOwn: x.by === id, createdAt: new Date(x.at).toISOString(), state, body: state === "shown" ? x.body : "", pinned: x.pinned && state === "shown", reported: x.reports.some((r) => r.by === id),
          replyTo: q && state === "shown" ? { id: q.id, authorName: nameOf(q.by), snippet: q.deleted ? "Message deleted" : q.hidden ? "Message removed" : q.body.slice(0, 140) } : null,
          reactions: state === "shown" ? reactions.flatMap((key) => { const all = x.reacts.filter((r) => r.key === key); return all.length ? [{ key, count: all.length, mine: all.some((r) => r.by === id) }] : []; }) : [] };
      };
      return {
        group: { id: g.id, name: g.name, description: g.description, closed: false, announcementsOnly: g.announcementsOnly, hasMinors: g.minors },
        me: { admin: m.admin, muted: m.notify === "OFF", notify: m.notify, readOnly: !!m.readOnly, waiting, canSend: !waiting && !m.readOnly && (m.admin || !g.announcementsOnly) },
        memberCount: new Set([...Object.keys(g.members), ...g.messages.map((x) => x.by)]).size, olderThan: seen.length > PAGE ? page[0]!.id : null,
        pinned: g.messages.filter(mayShow).map(show).filter((x) => x.pinned), messages: page.map(show),
      };
    },
    readGroup: (id, v) => { const { g, m } = group(id, v.groupId); agreed(id); m.readAt = Math.max(m.readAt, message(g, v.messageId).at); if (summary(g, id!).unread === 0) for (const n of db.notices) if (n.to === id && n.about.endsWith(`:group:${g.id}`)) n.read = true; return ok; },
    send: (id, v) => {
      const { g, m } = group(id, v.groupId); agreed(id);
      if (m.readOnly) no("Parents can read this group. Only members post.", "NOT_ALLOWED", 403);
      if (!enough(g)) no("This group includes members under 18, so posting waits until at least three members can use it, including an adult.", "NOT_ALLOWED", 403);
      if (g.announcementsOnly && !m.admin) no("Only group admins post here.", "NOT_ALLOWED", 403);
      g.messages.push(msg(id!, v.body, 0, { replyTo: v.replyToId })); tell(id, listening(g, id!), `New messages in ${g.name}.`, `/community/${g.id}`, `chat:group:${g.id}`); return ok;
    },
    react: (id, v) => { const { g, m } = group(id, v.groupId); if (m.readOnly) no("Parents can read this group. Only members react.", "NOT_ALLOWED", 403); const x = message(g, v.messageId); x.reacts = [...x.reacts.filter((r) => !(r.by === id && r.key === v.reaction)), ...(v.on ? [{ by: id!, key: v.reaction }] : [])]; return ok; },
    deleteMessage: (id, v) => { const x = message(group(id, v.groupId).g, v.messageId); if (x.by !== id) no("You can only delete your own message.", "NOT_ALLOWED", 403); x.deleted = true; if (!x.reports.some((r) => r.open)) x.body = ""; return ok; },
    pinMessage: (id, v) => { const { g, m } = group(id, v.groupId); if (!m.admin) no("Only a group admin can pin.", "NOT_ALLOWED", 403); message(g, v.messageId).pinned = v.pinned; if (v.pinned) tell(id, listening(g, id!), `A message was pinned in ${g.name}.`, `/community/${g.id}`, `pin:group:${g.id}`); return ok; },
    reportMessage: (id, v) => { const x = message(group(id, v.groupId).g, v.messageId); if (!x.reports.some((r) => r.by === id && r.open)) { x.reports.push({ id: newId("r"), by: id!, reason: v.reason, open: true }); tell(id, office().filter((y) => y !== x.by), "Something was reported and needs a look.", "/office/review"); } return ok; },
    groupNotify: (id, v) => { group(id, v.groupId).m.notify = v.level; return ok; },
    leaveGroup: (id, v) => { delete group(id, v.groupId).g.members[id!]; for (const kind of ["chat", "pin"]) takeBack(db.notices, `${kind}:group:${v.groupId}`, id!); return ok; },
    blocks: (id) => ({ people: blocked(id).map((b) => ({ id: `${id}-hides-${b}`, name: nameOf(b) })) }),
    block: (id, { from }) => {
      const by = from.kind === "post" ? post(id, from.eventId, from.postId).by : message(group(id, from.groupId).g, from.messageId).by;
      if (by === id) no("You can’t block yourself."); db.blocks[id!] = [...blocked(id).filter((b) => b !== by), by]; return ok;
    },
    unblock: (id, { blockId }) => { db.blocks[who(id).id] = blocked(id).filter((b) => `${id}-hides-${b}` !== blockId); return ok; },
    notices: (id) => ({ notices: db.notices.filter((n) => n.to === id).map((n) => ({ ...n, at: new Date(n.at).toISOString() })) }),
    readNotices: (id, { ids }) => { for (const n of db.notices) if (n.to === id && ids.includes(n.id)) n.read = true; return ok; },
    saveDevice: () => ok,

    club: (id) => { need(id, "director"); return { clubs: db.clubs.filter((c) => c.director === id).map((c) => ({ ...c, packet: packet(c) })) }; },
    attendance: (id, v) => {
      const c = club(id, v.clubId), note = c.meetings.find((m) => m.id === v.meetingId);
      if (v.meetingId ? !note || v.version !== note.version : c.meetings.length) no("Someone else saved attendance first. Look at the list again before you save.", "CONFLICT", 409);
      const said = new Map(v.members.map((m) => [m.id, m.present])); if (c.members.some((m) => !said.has(m.id))) no("The member list has changed. Look at it again before you save.", "CONFLICT", 409);
      const present = c.members.filter((m) => said.get(m.id)).map((m) => m.id);
      if (note) Object.assign(note, { present, version: String(Number(note.version) + 1) }); else c.meetings.push({ id: newId("mt"), title: "Club meeting", version: "1", present });
      return ok;
    },
    answerSignup: (id, v) => { const c = club(id, v.clubId); const s = c.signups.find((x) => x.id === v.signupId) ?? no("That sign-up was already answered."); if (s.version !== v.version) no("This sign-up has changed. Look at it again.", "CONFLICT", 409); c.signups = c.signups.filter((x) => x !== s); if (v.accept) c.members.push({ id: s.id, name: s.child, level: s.level, slip: false, staff: false }); tell(id, people.filter((p) => p.name === s.by).map((p) => p.id), v.accept ? `Your child’s sign-up for ${c.name} was accepted.` : `${c.name} answered your child’s sign-up. Ask the club director about it.`, "/"); return ok; },
    remindSlips: (id, v) => {
      const c = club(id, v.clubId); if (packet(c)?.eventId !== v.eventId) return { families: 0 };
      const missing = c.members.filter((m) => !m.slip);
      tell(id, db.children.filter((k) => missing.some((m) => m.id === k.id)).map((k) => k.of), `A permission slip is needed before ${event(v.eventId).name}.`, "/family");
      return { families: missing.length };
    },
    clubView: (id) => clubView(id),
    startClubView: (id) => { if (!needsView(id)) no("Your account can’t open this.", "NOT_ALLOWED", 403); const old = runningView(id); if (old) old.stoppedAt = Date.now(); db.clubViews.push({ by: who(id).id, startedAt: Date.now(), until: Date.now() + 2 * H, stoppedAt: 0 }); return clubView(id); },
    stopClubView: (id) => { const v = runningView(id); if (v) v.stoppedAt = Date.now(); return ok; },
    areaClubs: (id) => { const clubs = areaClubs(id); const p = who(id); return { scope: looksAfterAll(id) ? "Every club" : p.ministries?.length === 1 ? (p.ministries[0] === "pathfinder" ? "Pathfinder clubs" : "Adventurer clubs") : "Pathfinder and Adventurer clubs", clubs: clubs.map((c) => areaView(c, id)) }; },
    areaClub: (id, { clubId }) => { const c = areaClubs(id).find((x) => x.id === clubId) ?? no("That club was not found.", "NOT_FOUND", 404); return { ...areaView(c, id), list: c.members.map((m) => ({ id: m.id, name: m.name, level: m.level, as: m.staff ? "staff" as const : "youth" as const })) }; },
    family: (id) => ({ children: db.children.filter((c) => c.of === who(id).id) }),
    classes: (id) => { const p = who(id); if (p.roles.includes("teacher")) return { teaching: true, classes: db.classes.filter((c) => c.teacher === p.id) }; return { teaching: false, classes: db.classes.filter((c) => c.students.some((s) => s.id === p.id)).map((c) => ({ ...c, students: [] })) }; },
    markStudent: (id, v) => { need(id, "teacher"); const k = db.classes.find((c) => c.id === v.classId && c.teacher === id); if (k?.marking === "locked") no("This class is closed for marks. Ask the event office."); const s = k?.students.find((x) => x.id === v.studentId) ?? no("That student was not found.", "NOT_FOUND", 404); if (s.locked) no(`${s.name} is already in the honor record. Ask the event office to change it.`); 
      const about = `mark:${k!.id}:${s.id}`, was = s.mark; s.mark = v.mark;
      if (v.mark !== "done") takeBack(db.notices, about);
      else if (was !== "done") {
        if (personById(s.id)) tell(id, [s.id], `You finished ${k!.name}.`, "/classes", about);
        tell(id, db.children.filter((c) => c.id === s.id).map((c) => c.of), `${k!.name} is marked done for your child.`, "/family", about);
      }
      return ok; },

    desks: (id) => ({ events: desks(id) }),
    desk: (id, { eventId }) => { needDesk(id, eventId); return { event: event(eventId), parties: db.registrations.filter((r) => r.eventId === eventId && (r.status === "confirmed" || r.status === "submitted")) }; },
    deskCheckIn: (id, v) => {
      needDesk(id, v.eventId); const all = db.registrations.filter((r) => r.eventId === v.eventId).flatMap((r) => r.people);
      const found = all.filter((p) => (v.pass ? p.pass === v.pass.trim() : v.personIds?.includes(p.id)));
      if (!found.length) no("That pass is not for this event. Send them to the help desk.", "NOT_FOUND", 404);
      const at = Math.min(Date.parse(v.doneAt) || Date.now(), Date.now());
      const answers = found.map((p) => {
        const say = (result: "in" | "already" | "see desk" | "not done", why = "") => ({ id: p.id, name: p.name, result, why });
        if (p.checkedInAt) return say("already");
        if (p.seeDesk) return say("see desk");
        if (at < p.undoneAt) return say("not done", "Staff changed this after it was done here.");
        p.checkedInAt = new Date(at).toISOString(); return say("in");
      });
      const { name } = event(v.eventId), came = new Set(answers.filter((a) => a.result === "in").map((a) => a.id));
      for (const r of db.registrations) if (r.people.some((p) => came.has(p.id))) tell(id, [r.by], r.people.length > 1 ? `People on your sign-up are checked in at ${name}.` : `You’re checked in at ${name}.`, "/events/passes", `in:${r.id}`);
      return { people: answers };
    },
    deskUndo: (id, v) => { needDesk(id, v.eventId); for (const r of db.registrations) if (r.eventId === v.eventId) for (const p of r.people) if (p.id === v.personId) { p.checkedInAt = null; p.undoneAt = Date.now(); if (!r.people.some((x) => x.checkedInAt)) takeBack(db.notices, `in:${r.id}`); } return ok; },
    review: (id) => { need(id, "staff"); return { reports: reports().map(({ row: _row, by: _by, group: _group, ...r }) => r), requests: requests() }; },
    closeReport: (id, v) => { need(id, "staff"); const r = reports().find((x) => x.id === v.reportId) ?? no("That report was already answered."); if (v.decision === "remove") { r.row.hidden = true; if (r.group) db.told.push({ id: newId("a"), to: r.by, group: r.group, text: "A message you wrote was taken down.", appeal: "To ask for another look, contact the conference office." }); } 
      if (v.decision === "remove") tell(id, [r.by], r.group ? "A message you wrote was taken down." : "A post you wrote was taken down.", "/community", `down:${r.id}`);
      tell(id, r.row.reports.filter((x) => x.open).map((x) => x.by), "Staff looked at what you reported. Thank you.", "/community", `looked:${r.id}`);
      for (const x of r.row.reports) x.open = false; return ok; },
    declineRequest: (id, v) => { need(id, "staff"); const [gid, person] = v.requestId.split(":"); const g = db.groups.find((x) => x.id === gid && x.asked.includes(person!)) ?? no("That request was already answered."); g.asked = g.asked.filter((a) => a !== person); tell(id, [person!], `Your request to join ${g.name} was not approved.`, "/community"); return ok; },
  };
}
export const practiceEvents = () => new PracticeSystem(eventsContract, seedEvents, handlers);
export { people };
