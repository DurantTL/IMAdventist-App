import { z } from "zod";
import { known, knownList, op } from "./core";

/** What the app needs from IMAdventist (events and clubs). Times are ISO 8601. Money is whole cents. */

const id = z.string().min(1).max(100);
const time = z.string();
const cents = z.number().int();
const rid = z.string().min(8).max(60);
const ok = z.object({ ok: z.literal(true) });
const none = z.object({});
const author = z.object({ name: z.string() });

export const eventRoles = ["director", "parent", "teen", "teacher", "music", "staff", "areaCoordinator", "youthAdmin", "clubsAdmin"] as const;
export type EventRole = (typeof eventRoles)[number];

export const meSchema = z.object({
  id, name: z.string(), email: z.string(), phone: z.string(),
  roles: knownList(z.enum(eventRoles), (r) => eventRoles.includes(r)),
  roleText: z.string(),
  history: z.array(z.object({ id, title: z.string(), when: z.string() })),
});

export const eventSchema = z.object({
  id, name: z.string(), place: z.string(), startsAt: time, endsAt: time, timezone: z.string(),
  image: z.string().describe("An https address, or empty. Practice data names a picture that ships in the app"),
  summary: z.string(), priceText: z.string(),
  registration: known(["open", "soon", "waitlist", "closed", "full"], "closed"),
  registerHere: z.boolean().describe("False when sign-up needs the website's form. Every event starts that way"),
  communityOpen: z.boolean(),
  myRegistrationId: id.nullable(),
});
export type EventCard = z.infer<typeof eventSchema>;

export const eventDetailSchema = eventSchema.extend({
  lodging: z.array(z.object({ id, label: z.string(), left: z.number().int().nullable().describe("Empty when the number is not known or not shared") })),
  schedule: z.array(z.object({ id, day: z.string(), time: z.string(), title: z.string(), place: z.string() })),
  pages: z.array(z.object({ id, title: z.string(), blocks: knownList(z.discriminatedUnion("type", [
    z.object({ type: z.literal("heading"), text: z.string() }), z.object({ type: z.literal("text"), text: z.string() }),
    z.object({ type: z.literal("list"), items: z.array(z.string()) }), z.object({ type: z.literal("link"), label: z.string(), url: z.string() }),
  ]), (b: { type?: string }) => ["heading", "text", "list", "link"].includes(b?.type ?? "")).describe("Plain words, in order. The app leaves out a type it does not know") })),
  webUrl: z.string(),
});

export const registrationSchema = z.object({
  id, eventId: id, eventName: z.string(), startsAt: time, endsAt: time, place: z.string(), label: z.string(),
  status: known(["submitted", "confirmed", "waitlisted", "cancelled", "other"], "other"),
  people: z.array(z.object({ id, name: z.string(), pass: z.string().describe("What the pass QR code holds, or empty when there is no pass yet"), checkedInAt: time.nullable() })),
  lodging: z.string(),
  totalCents: cents.nullable().describe("Both amounts are empty when someone else is billed"), paidCents: cents.nullable(),
  payText: z.string().describe("Who pays, in words, such as Your church is billed. Empty when the amounts say it"),
});
export type Registration = z.infer<typeof registrationSchema>;

export const topics = ["GENERAL", "QUESTIONS", "RIDES", "PRAYER"] as const;
export const reportReasons = ["CONDUCT", "HARASSMENT", "PRIVACY", "SPAM", "OTHER"] as const;
export const reactions = ["like", "love", "pray", "laugh", "celebrate"] as const;

const replySchema = z.object({ id, author, isOwn: z.boolean(), body: z.string().describe("Empty unless `state` is shown"), createdAt: time, state: known(["shown", "deleted", "hidden"], "hidden"), edited: z.boolean() });
export const postSchema = replySchema.extend({
  eventId: id, eventName: z.string(), topic: known(topics, "GENERAL"), pinned: z.boolean(),
  amens: z.number().int(), amen: z.boolean(), reported: z.boolean(), canReply: z.boolean(),
  replies: z.array(replySchema),
});
export type Post = z.infer<typeof postSchema>;

export const groupSchema = z.object({
  id, name: z.string(), description: z.string(), unread: z.number().int(), preview: z.string(),
  lastAt: time.nullable(), muted: z.boolean(), closed: z.boolean(),
  needsParent: z.boolean().describe("True for a teen until a parent gives permission. The group shows, and does not open"),
});
export type Group = z.infer<typeof groupSchema>;

export const messageSchema = z.object({
  id, author, isOwn: z.boolean(), createdAt: time, state: known(["shown", "deleted", "hidden"], "hidden"),
  body: z.string(), pinned: z.boolean(), reported: z.boolean(),
  replyTo: z.object({ id, authorName: z.string(), snippet: z.string() }).nullable(),
  reactions: knownList(z.object({ key: z.enum(reactions), count: z.number().int(), mine: z.boolean() }), (r: { key?: string }) => (reactions as readonly string[]).includes(r?.key ?? "")),
});
export type Message = z.infer<typeof messageSchema>;

const conversationSchema = z.object({
  group: groupSchema.pick({ id: true, name: true, description: true, closed: true }).extend({ announcementsOnly: z.boolean(), hasMinors: z.boolean() }),
  me: z.object({
    admin: z.boolean(), muted: z.boolean(), canSend: z.boolean(), waiting: z.boolean(),
    readOnly: z.boolean().describe("A parent reading their teen's group"),
    notify: known(["ALL", "ANNOUNCEMENTS", "OFF"], "ALL"),
  }),
  memberCount: z.number().int(),
  pinned: z.array(messageSchema).describe("Every pinned message, oldest first, whichever page it is on"),
  messages: z.array(messageSchema),
  olderThan: id.nullable(),
});

const todo = z.object({ id, title: z.string(), detail: z.string(), action: z.string(), icon: z.string(), link: z.string().describe("An app path such as /club/signups, or web:reports for a page on the website") });
export type Todo = z.infer<typeof todo>;

const childSchema = z.object({
  id, name: z.string(), clubName: z.string(), level: z.string(), requirementsDone: z.number().int(), requirements: z.number().int(),
  honors: z.array(z.string()),
  slips: z.array(z.object({ id, title: z.string(), due: z.string(), signedAt: time.nullable(), signedBy: z.string() })),
  next: z.array(z.object({ id, title: z.string(), when: z.string() })),
});
export type Child = z.infer<typeof childSchema>;

/** Where a club's sign-up for an event stands, furthest along first. */
export const clubSignUps = ["confirmed", "submitted", "waitlisted", "draft", "cancelled"] as const;
const areaClubSchema = z.object({
  id, name: z.string(), church: z.string().describe("Empty when no church is on file"), kind: known(["pathfinder", "adventurer", "other"], "other"),
  members: z.number().int().describe("Everyone on the roster: young people, adults and staff"),
  months: z.array(z.object({
    month: z.string().describe("YYYY-MM"),
    report: z.string().describe("Which report the club sends for this month: Monthly Record or Adventurer report"),
    status: known(["not due yet", "not submitted", "submitted", "reviewed", "other"], "other").describe("A saved draft is `not submitted`. `reviewed` is a staff mark: send it to a clubs administrator only, and `submitted` to everyone else"),
    pastDue: z.boolean().describe("Not submitted, and its due date has passed. A report that came in after its due date is not past due"),
  })).describe("The last few months, newest first"),
  next: z.object({ eventId: id, name: z.string(), startsAt: time, status: known([...clubSignUps, "not registered", "other"], "other").describe(`A club can have several teams. The first of these that any team has wins: ${clubSignUps.join(", ")}`), going: z.number().int().describe("People on the club's submitted and confirmed registrations") }).nullable().describe("The next published club event, and this club's registration for it"),
});
const deskEvent = eventSchema.pick({ id: true, name: true, place: true, startsAt: true, endsAt: true });
const deskPartySchema = registrationSchema.pick({ id: true, label: true, lodging: true }).extend({ people: z.array(z.object({ id, name: z.string(), checkedInAt: time.nullable(), seeDesk: z.boolean().describe("This person must see someone at the desk first. It never says why") })) });
const clubViewSchema = z.object({ needed: z.boolean(), until: time.nullable().describe("When the running view ends, or empty when none is running") });
export type AreaClub = z.infer<typeof areaClubSchema>;

export const eventsContract = {
  me: op({ method: "GET", path: "/me", input: none, output: meSchema, note: "The signed-in person and what they do here. Roles decide which buttons show; the system still checks every request. Leave out `parent` until a parent can be linked to a child. How conference staff jobs are listed waits on the sign-in choice." }),
  saveMe: op({ method: "PUT", path: "/me", input: z.object({ phone: z.string().max(30) }), output: ok, note: "Change my phone number." }),
  deleteAccount: op({ method: "DELETE", path: "/me", input: none, output: z.object({ ok: z.literal(true), doneBy: z.string() }), note: "Starts account deletion from inside the app. Both app stores require this. Answer `NOT_AVAILABLE` until it is decided which records are kept." }),
  home: op({ method: "GET", path: "/home", input: none, output: z.object({ greeting: z.string(), todos: z.array(todo) }), note: "New work for the website. What needs this person, most urgent first. Leave out anything about clubs a leader looks after: the app adds that itself from `areaClubs`, after the second step." }),

  events: op({ method: "GET", path: "/events", input: z.object({ q: z.string().optional() }), output: z.object({ events: z.array(eventSchema) }), open: true, note: "Upcoming public events. `myRegistrationId` is null when signed out." }),
  event: op({ method: "GET", path: "/events/:eventId", input: z.object({ eventId: id }), output: eventDetailSchema, open: true, note: "One event with its schedule and information pages." }),
  registrations: op({ method: "GET", path: "/registrations", input: none, output: z.object({ registrations: z.array(registrationSchema) }), note: "My sign-ups and passes. Kept on the device so a pass opens without a signal." }),
  register: op({
    method: "POST", path: "/events/:eventId/registrations", note: "A simple sign-up, for an event with `registerHere`. For any other, answer 409 `USE_WEBSITE` and the app opens the website form. Start with that answer for every event.",
    input: z.object({ eventId: id, people: z.array(z.object({ first: z.string().trim().min(1), last: z.string().trim().min(1), adult: z.boolean() })).min(1).max(12), lodgingId: id.nullable(), rid }),
    output: registrationSchema,
  }),

  webLink: op({ method: "POST", path: "/web-link", input: z.object({ to: z.string().max(200).describe("A named destination, never a raw address: pay:<registrationId>, register:<eventId>, slip:<slipId>, requests, club:roster, club:reports, club:signups, club:forms, club:money, music, records, area:records, area:club:<clubId>, youth. The system picks the page that fits the person's role") }), output: z.object({ url: z.string(), expiresAt: time }), note: "A short-lived link that works once and opens the website already signed in. Two-step sign-in still applies there." }),

  feed: op({ method: "GET", path: "/community", input: z.object({ eventId: id.optional(), topic: z.enum(topics).optional(), before: id.optional() }), output: z.object({ posts: z.array(postSchema), olderThan: id.nullable().describe("Send this as `before` to get the next page. Empty on the last page"), spaces: z.array(z.object({ eventId: id, name: z.string(), closesAt: time, paused: z.boolean().describe("Staff have paused new posts. Reading still works"), conduct: z.string(), conductVersion: z.number().int(), accepted: z.boolean().describe("This person accepted this version") })) }), note: "One page of posts from the communities this person belongs to, newest first. Pinned posts come first, on the first page only. Posts by blocked people are left out." }),
  acceptConduct: op({ method: "POST", path: "/community/:eventId/conduct", input: z.object({ eventId: id, version: z.number().int() }), output: ok, note: "Accept this version of the community rules before posting. Answer 409 `CONFLICT` when the rules have changed since." }),
  post: op({ method: "POST", path: "/community/:eventId/posts", input: z.object({ eventId: id, body: z.string().trim().min(2, "Write at least two characters.").max(1500), topic: z.enum(topics), parentId: id.nullable(), rid }), output: ok, offline: true, note: "A post, or a reply when `parentId` is set." }),
  amen: op({ method: "POST", path: "/community/:eventId/posts/:postId/amen", input: z.object({ eventId: id, postId: id, on: z.boolean() }), output: ok, note: "Say or take back Amen." }),
  deletePost: op({ method: "DELETE", path: "/community/:eventId/posts/:postId", input: z.object({ eventId: id, postId: id }), output: ok, note: "Delete my own post or reply." }),
  reportPost: op({ method: "POST", path: "/community/:eventId/posts/:postId/report", input: z.object({ eventId: id, postId: id, reason: z.enum(reportReasons), detail: z.string().max(500) }), output: ok, note: "Send a post to the people who review reports." }),

  groups: op({ method: "GET", path: "/groups", input: none, output: z.object({ groups: z.array(groupSchema), open: z.array(z.object({ id, name: z.string(), description: z.string(), requested: z.boolean() })), agreement: z.object({ version: z.number().int(), body: z.string(), accepted: z.boolean() }).nullable().describe("Empty when there is none to accept"), notices: z.array(z.object({ id, group: z.string(), text: z.string(), appeal: z.string() })).describe("What this person must know about a group, such as a message that was taken down. `appeal` says how to ask for another look, or is empty") }), note: "My standing groups, and groups I may ask to join. The same rules as club group chat on the website." }),
  acceptAgreement: op({ method: "POST", path: "/groups/agreement", input: z.object({ version: z.number().int() }), output: ok, note: "Accept the current chat agreement." }),
  askToJoin: op({ method: "POST", path: "/groups/:groupId/requests", input: z.object({ groupId: id, version: z.number().int() }), output: ok, note: "Conference staff approve each person." }),
  conversation: op({ method: "GET", path: "/groups/:groupId", input: z.object({ groupId: id, before: id.optional() }), output: conversationSchema, note: "One page of messages, oldest first: the newest page, or with `before`, the page just before that message. `olderThan` is the oldest message on this page, to send as the next `before`, or null when nothing is older. Reading does not mark the group read: `readGroup` does." }),
  readGroup: op({ method: "POST", path: "/groups/:groupId/read", input: z.object({ groupId: id, messageId: id }), output: ok, note: "This person has seen everything up to this message. An older message than last time changes nothing." }),
  send: op({ method: "POST", path: "/groups/:groupId/messages", input: z.object({ groupId: id, body: z.string().trim().min(1, "Write a message first.").max(2000), replyToId: id.nullable(), rid }), output: ok, offline: true, note: "Send a message." }),
  react: op({ method: "POST", path: "/groups/:groupId/messages/:messageId/reactions", input: z.object({ groupId: id, messageId: id, reaction: z.enum(reactions), on: z.boolean() }), output: ok, note: "Add or remove a reaction." }),
  deleteMessage: op({ method: "DELETE", path: "/groups/:groupId/messages/:messageId", input: z.object({ groupId: id, messageId: id }), output: ok, note: "Delete my own message. A reported message is kept for reviewers until the report is closed." }),
  pinMessage: op({ method: "POST", path: "/groups/:groupId/messages/:messageId/pin", input: z.object({ groupId: id, messageId: id, pinned: z.boolean() }), output: ok, note: "Group admins only." }),
  reportMessage: op({ method: "POST", path: "/groups/:groupId/messages/:messageId/report", input: z.object({ groupId: id, messageId: id, reason: z.enum(reportReasons), detail: z.string().max(500) }), output: ok, note: "Report a message." }),
  groupNotify: op({ method: "PUT", path: "/groups/:groupId/notify", input: z.object({ groupId: id, level: z.enum(["ALL", "ANNOUNCEMENTS", "OFF"]) }), output: ok, note: "Which messages alert this person." }),
  leaveGroup: op({ method: "POST", path: "/groups/:groupId/leave", input: z.object({ groupId: id }), output: ok, note: "Leave a group." }),

  blocks: op({ method: "GET", path: "/blocks", input: none, output: z.object({ people: z.array(z.object({ id: id.describe("The block, not the person"), name: z.string() })) }), note: "People I have blocked." }),
  block: op({ method: "POST", path: "/blocks", input: z.object({ from: z.discriminatedUnion("kind", [z.object({ kind: z.literal("post"), eventId: id, postId: id }), z.object({ kind: z.literal("message"), groupId: id, messageId: id })]) }), output: ok, note: "Hide everything by whoever wrote this post or message. No person's id is sent to the phone. Both app stores require blocking for posts by users." }),
  unblock: op({ method: "DELETE", path: "/blocks/:blockId", input: z.object({ blockId: id }), output: ok, note: "Show that person again." }),

  notices: op({ method: "GET", path: "/notices", input: none, output: z.object({ notices: z.array(z.object({ id, text: z.string(), at: time, read: z.boolean(), link: z.string() })) }), note: "New work for the website. The bell list, newest first." }),
  readNotices: op({ method: "POST", path: "/notices/read", input: z.object({ ids: z.array(id).min(1).max(200) }), output: ok, note: "Mark these read. One that came in while the list was open stays new." }),
  saveDevice: op({ method: "PUT", path: "/devices", input: z.object({ platform: z.enum(["ios", "android"]), build: z.enum(["test", "store"]), token: z.string().max(400), on: z.boolean() }), output: ok, note: "The phone's Apple or Google alert address. `test` means Apple's test alert service. An alert says only that something is new, never the words or a name." }),

  club: op({ step: true, method: "GET", path: "/clubs/mine", input: none, output: z.object({ clubs: z.array(z.object({
    id, name: z.string(), kind: known(["pathfinder", "adventurer", "other"], "other"),
    members: z.array(z.object({ id, name: z.string(), level: z.string(), slip: z.boolean() })),
    meetings: z.array(z.object({ id, title: z.string(), version: z.string().describe("Changes each time this note is saved, such as the time it was last saved"), present: z.array(id).describe("Members marked here") })).describe("Today's meeting notes. Empty when there is none yet"),
    signups: z.array(z.object({ id, version: z.number().int(), child: z.string(), level: z.string(), by: z.string(), relation: z.string() })),
    record: z.object({ month: z.string(), status: known(["not started", "started", "sent", "reviewed", "other"], "other") }),
    packet: z.object({ eventId: id, eventName: z.string(), ready: z.number().int(), total: z.number().int() }).nullable(),
  })) }), note: "What a director needs in the hand: today's attendance and what is waiting. Needs the second step. No birth dates, health or contact details." }),
  attendance: op({ step: true, method: "PUT", path: "/clubs/:clubId/attendance", input: z.object({ clubId: id, day: z.string().describe("YYYY-MM-DD"), meetingId: id.nullable().describe("The note this is for. Empty makes the first note of the day. A second one is made on the website"), version: z.string().describe("The `version` of that note this was based on, or empty for a new one"), members: z.array(z.object({ id, present: z.boolean() })).describe("Everyone on the list, here or not"), rid }), output: ok, offline: true, note: "Who is at today's meeting: the whole list each time. Answer 409 `CONFLICT` when someone else saved since that version, or when a new note is asked for and the day has one." }),
  answerSignup: op({ step: true, method: "POST", path: "/clubs/:clubId/signups/:signupId", input: z.object({ clubId: id, signupId: id, version: z.number().int(), accept: z.boolean() }), output: ok, note: "Accept or decline a child's sign-up. Answer 409 `CONFLICT` when it changed since that version, or 409 `USE_WEBSITE` when it must be finished on the website." }),
  remindSlips: op({ step: true, method: "POST", path: "/clubs/:clubId/slip-reminder", input: z.object({ clubId: id, eventId: id }), output: z.object({ families: z.number().int() }), note: "Later: the app has no button for this yet. Remind the club's own families whose permission slip for one outing is missing." }),

  clubView: op({ step: true, method: "GET", path: "/area/view", input: none, output: clubViewSchema, note: "Whether this person must start a view before seeing clubs, and when the one they started ends. A youth admin needs one. An area coordinator and a clubs administrator do not." }),
  startClubView: op({ step: true, method: "POST", path: "/area/view", input: none, output: clubViewSchema, note: "Starts the same two-hour, view-only coordinator view as the website, and records who started it and when. Starting again ends the running view and gives a new two hours. Signing out ends it, and so does losing the role. It also ends with the staff sign-in, and how the app learns of that waits on the sign-in choice." }),
  stopClubView: op({ method: "DELETE", path: "/area/view", input: none, output: ok, note: "Ends the view now, and records it. Fine to call when none is running." }),
  areaClubs: op({ step: true, method: "GET", path: "/area/clubs", input: none, output: z.object({ scope: z.string().describe("Which clubs these are, in words: Every club, or Pathfinder clubs"), clubs: z.array(areaClubSchema) }), note: "Every club an area coordinator, youth admin or clubs administrator looks after, and no other. Read the limits fresh on every request, and leave out visiting clubs. Answer 403 `CLUB_VIEW_REQUIRED` when `clubView` says one is needed and none is running. Counts only: no member names here." }),
  areaClub: op({ step: true, method: "GET", path: "/area/clubs/:clubId", input: z.object({ clubId: id }), output: areaClubSchema.extend({ list: z.array(z.object({ id, name: z.string(), as: known(["youth", "adult", "staff", "other"], "other"), level: z.string().describe("Class level, or empty") })) }), note: "One of those clubs with its member names and class levels, view only. No ages, birth dates, health, guardians or contact details. Answer 404 for a club outside what this person looks after, and 403 `CLUB_VIEW_REQUIRED` as in `areaClubs`." }),

  family: op({ method: "GET", path: "/family", input: none, output: z.object({ children: z.array(childSchema) }), note: "A parent's own children: progress, slips and what is next. A teen gets their own record. No health information. A slip can hold medical questions, so it is read and signed on the website (`slip:<slipId>`) and only its title and state come here. The website has no signed-in page for it yet. Parents see nothing until they can be linked to a child." }),

  classes: op({ step: true, method: "GET", path: "/classes", input: none, output: z.object({ teaching: z.boolean(), classes: z.array(z.object({ id, name: z.string(), eventName: z.string(), when: z.string(), place: z.string(), seats: z.number().int(), marking: known(["open", "locked"], "locked"), students: z.array(z.object({ id, name: z.string(), club: z.string(), mark: known(["none", "here", "done"], "none"), locked: z.boolean().describe("Already in the honor record, so it can't change here") })) })) }), note: "A teacher's classes with students, or a teen's own classes with an empty list of students." }),
  markStudent: op({ step: true, method: "POST", path: "/classes/:classId/marks", input: z.object({ classId: id, studentId: id, mark: z.enum(["none", "here", "done"]), rid }), output: ok, offline: true, note: "Mark a student here or finished, while `marking` is open and the student is not `locked`." }),

  desks: op({ step: true, method: "GET", path: "/desk", input: none, output: z.object({ events: z.array(deskEvent) }), note: "The events this person may check people in for, from their check-in permission on each event and not from a role name. An event drops off the day after it ends. Empty for everyone else." }),
  desk: op({ step: true, oneEvent: true, method: "GET", path: "/desk/:eventId", input: z.object({ eventId: id }), output: z.object({ event: deskEvent, parties: z.array(deskPartySchema) }), note: "The check-in list, for an event in `desks` only. No money and no pass codes: the system reads a scanned pass itself. The phone keeps this list for the last event opened, to work with no signal: names, parties and check-in state only. It goes when the event ends, at sign-out, and when this request is refused." }),
  deskCheckIn: op({ step: true, method: "POST", path: "/desk/:eventId/check-ins", input: z.object({ eventId: id, personIds: z.array(id).min(1).optional(), pass: z.string().max(200).optional(), doneAt: time.describe("When it was done at the desk. It may arrive later"), rid }), output: z.object({ people: z.array(z.object({ id, name: z.string(), result: known(["in", "already", "see desk", "not done"], "not done"), why: z.string().describe("For `not done`, in plain words. Otherwise empty") })) }), offline: true, note: "Check people in by list or by a scanned pass, with an answer for each person. One in a party can be turned down while the rest go in. A check-in made before a staff correction, but sent after it, is `not done` and changes nothing." }),
  deskUndo: op({ step: true, method: "POST", path: "/desk/:eventId/undo", input: z.object({ eventId: id, personId: id }), output: ok, note: "Undo a check-in. This is a staff correction: a check-in made before it can't bring the old state back." }),
  review: op({ step: true, method: "GET", path: "/review", input: none, output: z.object({
    reports: z.array(z.object({ id, where: z.string(), author: z.string(), body: z.string(), reason: z.string(), at: time, deletedByAuthor: z.boolean() })),
    requests: z.array(z.object({ id, name: z.string(), group: z.string(), role: z.string() })),
  }), note: "Reported posts and messages, and people asking to join a group. Conference staff only." }),
  closeReport: op({ step: true, method: "POST", path: "/review/reports/:reportId", input: z.object({ reportId: id, decision: z.enum(["keep", "remove"]) }), output: ok, note: "Keep the post up, or take it down." }),
  declineRequest: op({ step: true, method: "POST", path: "/review/requests/:requestId/decline", input: z.object({ requestId: id }), output: ok, note: "Decline. Approving always happens on the website (`requests`), where the person is matched to their record." }),
};
export type EventsContract = typeof eventsContract;
