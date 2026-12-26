import { z } from "zod";
import { op } from "./core";

/** What the app needs from IMAdventist (events and clubs). Times are ISO 8601. Money is whole cents. */

const id = z.string().min(1).max(100);
const time = z.string();
const cents = z.number().int();
const rid = z.string().min(8).max(60);
const ok = z.object({ ok: z.literal(true) });
const none = z.object({});
const person = z.object({ id, name: z.string() });

export const eventRoles = ["director", "parent", "teen", "teacher", "music", "staff", "areaCoordinator", "youthAdmin", "clubsAdmin"] as const;
export type EventRole = (typeof eventRoles)[number];

export const meSchema = z.object({
  id, name: z.string(), about: z.string(), email: z.string(), phone: z.string(),
  roles: z.array(z.enum(eventRoles)),
  roleText: z.string(),
  history: z.array(z.object({ id, title: z.string(), when: z.string() })),
});

export const eventSchema = z.object({
  id, name: z.string(), place: z.string(), startsAt: time, endsAt: time, timezone: z.string(),
  image: z.string().describe("An https address, or the name of a picture that ships in the app"),
  summary: z.string(), priceText: z.string(),
  registration: z.enum(["open", "soon", "closed", "full"]),
  communityOpen: z.boolean(),
  myRegistrationId: id.nullable(),
});
export type EventCard = z.infer<typeof eventSchema>;

export const eventDetailSchema = eventSchema.extend({
  lodging: z.array(z.object({ id, label: z.string(), left: z.number().int().nullable() })),
  schedule: z.array(z.object({ id, day: z.string(), time: z.string(), title: z.string(), place: z.string() })),
  pages: z.array(z.object({ id, title: z.string(), body: z.string() })),
  webUrl: z.string(),
});

export const registrationSchema = z.object({
  id, eventId: id, eventName: z.string(), startsAt: time, place: z.string(), label: z.string(),
  status: z.enum(["submitted", "confirmed", "waitlisted", "cancelled"]),
  people: z.array(z.object({ id, name: z.string(), pass: z.string().describe("What the pass QR code holds"), checkedInAt: time.nullable() })),
  lodging: z.string(), totalCents: cents, paidCents: cents,
});
export type Registration = z.infer<typeof registrationSchema>;

export const topics = ["GENERAL", "QUESTIONS", "RIDES", "PRAYER"] as const;
export const reportReasons = ["CONDUCT", "HARASSMENT", "PRIVACY", "SPAM", "OTHER"] as const;
export const reactions = ["like", "love", "pray", "laugh", "celebrate"] as const;

const replySchema = z.object({ id, author: person, isOwn: z.boolean(), body: z.string(), createdAt: time });
export const postSchema = replySchema.extend({
  eventId: id, eventName: z.string(), topic: z.enum(topics), pinned: z.boolean(),
  amens: z.number().int(), amen: z.boolean(), reported: z.boolean(), canReply: z.boolean(),
  replies: z.array(replySchema),
});
export type Post = z.infer<typeof postSchema>;

export const groupSchema = z.object({
  id, name: z.string(), description: z.string(), unread: z.number().int(), preview: z.string(),
  lastAt: time.nullable(), muted: z.boolean(), closed: z.boolean(),
});
export type Group = z.infer<typeof groupSchema>;

export const messageSchema = z.object({
  id, author: person, isOwn: z.boolean(), createdAt: time, state: z.enum(["shown", "deleted", "hidden"]),
  body: z.string(), pinned: z.boolean(), reported: z.boolean(),
  replyTo: z.object({ id, authorName: z.string(), snippet: z.string() }).nullable(),
  reactions: z.array(z.object({ key: z.enum(reactions), count: z.number().int(), mine: z.boolean() })),
});
export type Message = z.infer<typeof messageSchema>;

const conversationSchema = z.object({
  group: groupSchema.pick({ id: true, name: true, description: true, closed: true }).extend({ announcementsOnly: z.boolean(), hasMinors: z.boolean() }),
  me: z.object({
    admin: z.boolean(), muted: z.boolean(), canSend: z.boolean(), waiting: z.boolean(),
    readOnly: z.boolean().describe("A parent reading their teen's group"),
    notify: z.enum(["ALL", "ANNOUNCEMENTS", "OFF"]),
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
  slips: z.array(z.object({ id, title: z.string(), due: z.string(), text: z.string(), signedAt: time.nullable(), signedBy: z.string() })),
  next: z.array(z.object({ id, title: z.string(), when: z.string() })),
});
export type Child = z.infer<typeof childSchema>;

const areaClubSchema = z.object({
  id, name: z.string(), church: z.string().describe("Empty when no church is on file"), kind: z.enum(["pathfinder", "adventurer"]),
  members: z.number().int().describe("Everyone on the roster: young people, adults and staff"),
  report: z.enum(["Monthly Record", "Adventurer report"]).describe("Which monthly report this club sends"),
  months: z.array(z.object({
    month: z.string().describe("YYYY-MM"),
    status: z.enum(["not due yet", "not submitted", "submitted", "reviewed"]).describe("A saved draft is `not submitted`. `reviewed` is a staff mark: send it to a clubs administrator only, and `submitted` to everyone else"),
    pastDue: z.boolean().describe("Not submitted, and its due date has passed. A report that came in after its due date is not past due"),
  })).describe("The last few months, newest first"),
  next: z.object({ eventId: id, name: z.string(), startsAt: time, status: z.enum(["not registered", "submitted", "confirmed"]), going: z.number().int() }).nullable().describe("The next published club event, and this club's registration for it"),
});
const deskPartySchema = registrationSchema.pick({ id: true, label: true, lodging: true }).extend({ people: z.array(z.object({ id, name: z.string(), checkedInAt: time.nullable() })) });
const clubViewSchema = z.object({ needed: z.boolean(), until: time.nullable().describe("When the running view ends, or empty when none is running") });
export type AreaClub = z.infer<typeof areaClubSchema>;

export const signature = z.object({
  name: z.string().trim().min(3, "Type the full name of the person signing."),
  drawing: z.string().max(40_000).describe("SVG path data drawn with a finger, or empty when typed only"),
});

export const eventsContract = {
  me: op({ method: "GET", path: "/me", input: none, output: meSchema, note: "The signed-in person and what they do here. Roles decide which buttons show; the system still checks every request." }),
  saveMe: op({ method: "PUT", path: "/me", input: z.object({ about: z.string().max(300), phone: z.string().max(30) }), output: ok, note: "Edit the short profile." }),
  deleteAccount: op({ method: "DELETE", path: "/me", input: none, output: z.object({ ok: z.literal(true), doneBy: z.string() }), note: "Starts account deletion from inside the app. Both app stores require this." }),
  home: op({ method: "GET", path: "/home", input: none, output: z.object({ greeting: z.string(), todos: z.array(todo) }), note: "What needs this person, most urgent first. Leave out anything about clubs a leader looks after: the app adds that itself from `areaClubs`, after the second step." }),

  events: op({ method: "GET", path: "/events", input: z.object({ q: z.string().optional() }), output: z.object({ events: z.array(eventSchema) }), open: true, note: "Upcoming public events. `myRegistrationId` is null when signed out." }),
  event: op({ method: "GET", path: "/events/:eventId", input: z.object({ eventId: id }), output: eventDetailSchema, open: true, note: "One event with its schedule and information pages." }),
  registrations: op({ method: "GET", path: "/registrations", input: none, output: z.object({ registrations: z.array(registrationSchema) }), note: "My sign-ups and passes. Kept on the device so a pass opens without a signal." }),
  register: op({
    method: "POST", path: "/events/:eventId/registrations", note: "A simple sign-up. When an event needs its full form, answer 409 USE_WEBSITE and the app opens the website form signed in.",
    input: z.object({ eventId: id, people: z.array(z.object({ first: z.string().trim().min(1), last: z.string().trim().min(1), adult: z.boolean() })).min(1).max(12), lodgingId: id.nullable(), rid }),
    output: registrationSchema,
  }),

  webLink: op({ method: "POST", path: "/web-link", input: z.object({ to: z.string().max(200).describe("A named destination, never a raw address: pay:<registrationId>, register:<eventId>, club:roster, club:reports, club:forms, club:money, music, records, area:records, area:club:<clubId>, youth. The system picks the page that fits the person's role") }), output: z.object({ url: z.string(), expiresAt: time }), note: "A short-lived link that works once and opens the website already signed in. Two-step sign-in still applies there." }),

  feed: op({ method: "GET", path: "/community", input: z.object({ eventId: id.optional(), topic: z.enum(topics).optional() }), output: z.object({ posts: z.array(postSchema), spaces: z.array(z.object({ eventId: id, name: z.string(), closesAt: time, conduct: z.string(), accepted: z.boolean() })) }), note: "Posts from the communities this person belongs to, newest first, pinned on top. Posts by blocked people are left out." }),
  acceptConduct: op({ method: "POST", path: "/community/:eventId/conduct", input: z.object({ eventId: id }), output: ok, note: "Accept the community rules once before posting." }),
  post: op({ method: "POST", path: "/community/:eventId/posts", input: z.object({ eventId: id, body: z.string().trim().min(2, "Write at least two characters.").max(1500), topic: z.enum(topics), parentId: id.nullable(), rid }), output: ok, offline: true, note: "A post, or a reply when `parentId` is set." }),
  amen: op({ method: "POST", path: "/community/posts/:postId/amen", input: z.object({ postId: id, on: z.boolean() }), output: ok, note: "Say or take back Amen." }),
  deletePost: op({ method: "DELETE", path: "/community/posts/:postId", input: z.object({ postId: id }), output: ok, note: "Delete my own post or reply." }),
  reportPost: op({ method: "POST", path: "/community/posts/:postId/report", input: z.object({ postId: id, reason: z.enum(reportReasons), detail: z.string().max(500) }), output: ok, note: "Send a post to the people who review reports." }),

  groups: op({ method: "GET", path: "/groups", input: none, output: z.object({ groups: z.array(groupSchema), open: z.array(z.object({ id, name: z.string(), description: z.string(), requested: z.boolean() })), agreement: z.object({ version: z.number().int(), body: z.string(), accepted: z.boolean() }) }), note: "My standing groups, and groups I may ask to join. The same rules as club group chat on the website." }),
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

  blocks: op({ method: "GET", path: "/blocks", input: none, output: z.object({ people: z.array(person) }), note: "People I have blocked." }),
  block: op({ method: "POST", path: "/blocks", input: z.object({ personId: id, on: z.boolean() }), output: ok, note: "Hide a person's posts and messages from me. Both app stores require this for posts by users." }),

  notices: op({ method: "GET", path: "/notices", input: none, output: z.object({ notices: z.array(z.object({ id, text: z.string(), at: time, read: z.boolean(), link: z.string() })) }), note: "The bell list." }),
  readNotices: op({ method: "POST", path: "/notices/read", input: none, output: ok, note: "Mark all read." }),
  saveDevice: op({ method: "PUT", path: "/devices", input: z.object({ platform: z.enum(["ios", "android"]), token: z.string().max(400), on: z.boolean() }), output: ok, note: "The phone's Apple or Google alert address. An alert says only that something is new, never the words or a name." }),

  club: op({ step: true, method: "GET", path: "/clubs/mine", input: none, output: z.object({ clubs: z.array(z.object({
    id, name: z.string(), kind: z.enum(["pathfinder", "adventurer"]),
    members: z.array(z.object({ id, name: z.string(), level: z.string(), present: z.boolean(), slip: z.boolean() })),
    signups: z.array(z.object({ id, child: z.string(), level: z.string(), by: z.string(), relation: z.string() })),
    record: z.object({ month: z.string(), status: z.enum(["not started", "started", "sent", "reviewed"]) }),
    packet: z.object({ eventId: id, eventName: z.string(), ready: z.number().int(), total: z.number().int() }).nullable(),
  })) }), note: "What a director needs in the hand: today's attendance and what is waiting. Needs the second step. No birth dates, health or contact details." }),
  attendance: op({ step: true, method: "PUT", path: "/clubs/:clubId/attendance", input: z.object({ clubId: id, day: z.string(), present: z.array(id), rid }), output: ok, offline: true, note: "Who is at today's meeting." }),
  answerSignup: op({ step: true, method: "POST", path: "/clubs/:clubId/signups/:signupId", input: z.object({ clubId: id, signupId: id, accept: z.boolean() }), output: ok, note: "Accept or decline a child's sign-up." }),
  remindSlips: op({ step: true, method: "POST", path: "/clubs/:clubId/slip-reminder", input: z.object({ clubId: id }), output: z.object({ families: z.number().int() }), note: "Remind the club's own families whose permission slip is missing." }),

  clubView: op({ step: true, method: "GET", path: "/area/view", input: none, output: clubViewSchema, note: "Whether this person must start a view before seeing clubs, and when the one they started ends. A youth admin needs one. An area coordinator and a clubs administrator do not." }),
  startClubView: op({ step: true, method: "POST", path: "/area/view", input: none, output: clubViewSchema, note: "Starts the same two-hour, view-only coordinator view as the website, and records who started it and when. Starting again while one is running keeps its end time. Signing out ends it, and so does losing the role." }),
  stopClubView: op({ method: "DELETE", path: "/area/view", input: none, output: ok, note: "Ends the view now, and records it. Fine to call when none is running." }),
  areaClubs: op({ step: true, method: "GET", path: "/area/clubs", input: none, output: z.object({ scope: z.string().describe("Which clubs these are, in words: Every club, or Pathfinder clubs"), clubs: z.array(areaClubSchema) }), note: "Every club an area coordinator, youth admin or clubs administrator looks after, and no other. Read the limits fresh on every request, and leave out visiting clubs. Answer 403 `CLUB_VIEW_REQUIRED` when `clubView` says one is needed and none is running. Counts only: no member names here." }),
  areaClub: op({ step: true, method: "GET", path: "/area/clubs/:clubId", input: z.object({ clubId: id }), output: areaClubSchema.extend({ list: z.array(z.object({ id, name: z.string(), as: z.enum(["youth", "adult", "staff"]), level: z.string().describe("Class level, or empty") })) }), note: "One of those clubs with its member names and class levels, view only. No ages, birth dates, health, guardians or contact details. Answer 404 for a club outside what this person looks after, and 403 `CLUB_VIEW_REQUIRED` as in `areaClubs`." }),

  family: op({ method: "GET", path: "/family", input: none, output: z.object({ children: z.array(childSchema) }), note: "A parent's own children: progress, slips and what is next. A teen gets their own record. No health information." }),
  signSlip: op({ method: "POST", path: "/slips/:slipId/sign", input: z.object({ slipId: id, signature, rid }), output: ok, offline: true, note: "Sign a permission slip." }),

  classes: op({ method: "GET", path: "/classes", input: none, output: z.object({ teaching: z.boolean(), classes: z.array(z.object({ id, name: z.string(), eventName: z.string(), when: z.string(), place: z.string(), seats: z.number().int(), students: z.array(z.object({ id, name: z.string(), club: z.string(), mark: z.enum(["none", "here", "done"]) })) })) }), note: "A teacher's classes with students, or a teen's own classes with an empty list of students." }),
  markStudent: op({ method: "POST", path: "/classes/:classId/marks", input: z.object({ classId: id, studentId: id, mark: z.enum(["none", "here", "done"]), rid }), output: ok, offline: true, note: "Mark a student here or finished." }),

  desks: op({ step: true, method: "GET", path: "/desk", input: none, output: z.object({ events: z.array(eventSchema.pick({ id: true, name: true, place: true, startsAt: true, endsAt: true })) }), note: "The events this person may check people in for, from their check-in permission on each event and not from a role name. An event drops off the day after it ends. Empty for everyone else." }),
  desk: op({ step: true, method: "GET", path: "/desk/:eventId", input: z.object({ eventId: id }), output: z.object({ eventName: z.string(), parties: z.array(deskPartySchema) }), note: "The check-in list, for an event in `desks` only. No money and no pass codes: the system reads a scanned pass itself." }),
  deskCheckIn: op({ step: true, method: "POST", path: "/desk/:eventId/check-ins", input: z.object({ eventId: id, personIds: z.array(id).min(1).optional(), pass: z.string().max(200).optional(), rid }), output: z.object({ names: z.array(z.string()), already: z.boolean() }), offline: true, note: "Check people in by list or by a scanned pass." }),
  deskUndo: op({ step: true, method: "POST", path: "/desk/:eventId/undo", input: z.object({ eventId: id, personId: id }), output: ok, note: "Undo a check-in." }),
  review: op({ method: "GET", path: "/review", input: none, output: z.object({
    reports: z.array(z.object({ id, where: z.string(), author: z.string(), body: z.string(), reason: z.string(), at: time, deletedByAuthor: z.boolean() })),
    requests: z.array(z.object({ id, name: z.string(), group: z.string(), role: z.string(), screening: z.enum(["current", "not current"]) })),
  }), note: "Reported posts and messages, and people asking to join a group. Conference staff only." }),
  closeReport: op({ method: "POST", path: "/review/reports/:reportId", input: z.object({ reportId: id, decision: z.enum(["keep", "remove"]) }), output: ok, note: "Keep the post up, or take it down." }),
  answerRequest: op({ method: "POST", path: "/review/requests/:requestId", input: z.object({ requestId: id, approve: z.boolean() }), output: ok, note: "Approve or decline. The website keeps the record check; answer 409 USE_WEBSITE when a person must be matched there first." }),
};
export type EventsContract = typeof eventsContract;
