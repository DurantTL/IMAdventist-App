import { z } from "zod";
import { known, knownList, op } from "./core";

/** What the app needs from the Camp Heritage camp system. Days are YYYY-MM-DD. Money is whole cents. */

const id = z.string().min(1).max(100);
const rid = z.string().min(8).max(60);
const doneAt = z.string().describe("When it was done on the device, ISO 8601. It may arrive later. Camp keeps the arrival time today, and whether it also keeps this one is not decided");
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date such as 2015-06-30.");
const cents = z.number().int();
const ok = z.object({ ok: z.literal(true) });
const none = z.object({});
const signature = z.object({ name: z.string().trim().min(3, "Type the full name of the person signing.") });

export const campRoles = ["director", "office", "nurse", "counselor", "kitchen", "store"] as const;
export type CampRole = (typeof campRoles)[number];

export const weekSchema = z.object({
  id, name: z.string(), ages: z.string(), minAge: z.number().int(), maxAge: z.number().int(), startsOn: z.string(), endsOn: z.string(),
  seatsLeft: z.object({ female: z.number().int(), male: z.number().int() }).describe("Each village has its own places"), open: z.boolean(), text: z.string(),
  how: known(["app", "website"], "website").describe("`website` for a week people apply for. `webLink` opens it, and `signUp` answers `USE_WEBSITE`"),
  household: z.boolean().describe("A grown-up in the family signs up before a child can"),
});
export type Week = z.infer<typeof weekSchema>;

const activity = z.object({ id, name: z.string(), rule: z.string(), minAge: z.number().int(), seatsLeft: z.record(z.string(), z.number().int()).describe("Places left in each week, by week id") });
const stepKeys = ["signup", "health", "activities", "photo"] as const;

export const childSchema = z.object({
  id, first: z.string(), name: z.string(), age: z.number().int(), grownUp: z.boolean().describe("A grown-up in a household week. They pick no activities"),
  picture: z.string().describe("The family's own picture of the child, an https address, or empty"),
  week: weekSchema.pick({ id: true, name: true, startsOn: true, endsOn: true }).nullable(),
  waitlisted: z.boolean(), cabin: z.string(), stage: known(["none", "before", "at", "after"], "none"),
  steps: knownList(z.object({ key: z.enum(stepKeys), title: z.string(), detail: z.string(), done: z.boolean() }), (s: { key?: string }) => (stepKeys as readonly string[]).includes(s?.key ?? "")).describe("`health` says only whether the form is finished, never what is in it"),
  activityIds: z.array(id), activityLimit: z.number().int().describe("How many this child may pick"), packed: z.array(z.string()), pickup: z.array(z.string()),
  photos: known(["yes", "no", "unanswered"], "unanswered"), storeCents: cents, dailyLimitCents: cents.describe("0 means no limit"),
  purchases: z.array(z.object({ id, item: z.string(), cents, when: z.string() })),
  updates: z.array(z.object({ id, text: z.string(), when: z.string() })).describe("Arrived, went home and other plain updates. Never name a health matter, or the nurse. Reword any camp text that does"),
  owedCents: cents.describe("Choices made on the website, such as rides or shirts, can change it"),
});
export type CampChild = z.infer<typeof childSchema>;

const medicine = z.object({ id, name: z.string(), dose: z.string(), time: z.string() });
/** The answers camp staff can correct, always all three together. An empty answer means nobody has answered it. */
export const healthFields = ["allergies", "food", "limits"] as const;
export type HealthField = (typeof healthFields)[number];
const answer = z.string().trim().min(1, "Write None if there is nothing. An empty answer means nobody answered.").max(500);
const healthForm = z.object({
  allergies: z.string(), food: z.string(), limits: z.string(),
  medicines: z.array(medicine.extend({ reason: z.string(), how: z.string().describe("How it is taken"), started: z.string() })),
  sections: z.array(z.object({ title: z.string(), answers: z.array(z.object({ question: z.string(), answer: z.string() })) })).describe("Every other answer on the form, in camp's order: health history, parents and backup contacts, insurance, immunizations and agreements. Leave none out"),
}).describe("An empty answer means it was not answered, never \"none\"");

export const threadDesks = ["office", "nurse", "director"] as const;
export type ThreadDesk = (typeof threadDesks)[number];
export const threadSchema = z.object({
  id, with: z.string(), to: z.enum(threadDesks).describe("Who at camp answers it"), about: z.string(),
  messages: z.array(z.object({ id, mine: z.boolean(), author: z.string(), body: z.string(), when: z.string() })),
});
export type Thread = z.infer<typeof threadSchema>;

export const camperSchema = z.object({
  id, name: z.string(), age: z.number().int(), cabin: z.string(), status: z.enum(["coming", "here", "home"]),
  arrived: z.string().nullable(), leftWith: z.string().nullable(),
  missing: z.array(z.object({ key: known(["signature", "activity", "photo", "form"], "form"), title: z.string() })).describe("What check-in still needs. The first three can be answered at the desk, in `filledIn`. `form` is an unfinished health form: the family finishes it on the website, and check-in waits"),
  medicines: z.object({ toCount: z.number().int(), toReturn: z.number().int() }).nullable().describe("How many are waiting, never which. Null for a job that may not see it"),
  pickup: z.array(z.string()).nullable().describe("Null for a job that may not see it"),
  care: z.object({ allergies: z.string(), food: z.string(), limits: z.string().nullable() }).nullable().describe("Null for a job that may not see it. The kitchen gets allergies and food, and no limits. An empty answer means it was not answered"),
});
export type Camper = z.infer<typeof camperSchema>;

export const screeningQuestions = ["Fever, cough or sore throat this week?", "Stomach sickness in the last two days?", "Rash, lice or open sores?", "Near anyone with a contagious illness?"];
export const incidentKinds = ["injury", "illness", "behavior", "safety"] as const;

/** Words a family agrees to. The app puts the camper's name where the text says `{camper}`. */
const wording = z.object({ version: z.number().int(), text: z.string() });

export const campContract = {
  me: op({ method: "GET", path: "/me", input: none, output: z.object({ id, name: z.string(), family: z.boolean(), role: z.enum(campRoles).nullable().catch(null), healthOff: z.boolean().describe("True when camp has turned the health tools off. The app hides them") }), note: "Whether this is a camp family account, or a camp job. One account is never both. Camp has no request to delete an account yet: it must first decide which records it keeps." }),
  info: op({ method: "GET", path: "/info", input: none, open: true, note: "Public camp information, with the exact wording a family is asked to agree to.", output: z.object({
    about: z.string(), phone: z.string(), address: z.string(), weeks: z.array(weekSchema), activities: z.array(activity),
    packing: z.array(z.string()), day: z.array(z.object({ time: z.string(), title: z.string() })),
    storeLimits: z.array(cents).describe("The daily store limits a family can choose. Whole dollars. 0 means no limit"),
    wording: z.object({ photo: wording, care: wording.describe("Camp's statement on care and emergency treatment. The parent reads it before typing their name at check-in"), health: z.string().describe("Who sees the health form") }),
  }) }),
  news: op({ method: "GET", path: "/news", input: none, output: z.object({ news: z.array(z.object({ id, title: z.string(), text: z.string(), when: z.string(), week: z.string().describe("The name of the week it is for. Empty when it is for everyone") })) }), note: "News from camp, newest first: what is for everyone, and what is for a week this family is signed up for." }),
  notices: op({ method: "GET", path: "/notices", input: none, output: z.object({ notices: z.array(z.object({ id, text: z.string(), at: z.string(), read: z.boolean(), link: z.string() })) }), note: "Camp's part of the bell list. The app shows it with IMAdventist's. Never name a health matter, or the nurse. Reword any camp text that does before it goes in a notice, an update or an alert." }),
  readNotices: op({ method: "POST", path: "/notices/read", input: none, output: ok, note: "Mark every camp notice read." }),
  saveDevice: op({ method: "PUT", path: "/devices", input: z.object({ platform: z.enum(["ios", "android"]), build: z.enum(["test", "store"]), token: z.string().max(400), on: z.boolean() }), output: ok, note: "The phone's Apple or Google alert address. `test` means Apple's test alert service. An alert says only that something is new." }),

  children: op({ method: "GET", path: "/family/children", input: none, output: z.object({ children: z.array(childSchema) }), note: "A parent's own children at camp. No health details." }),
  signUp: op({ method: "POST", path: "/family/sign-ups", input: z.object({ childId: id.nullable(), first: z.string().trim().max(40), last: z.string().trim().max(40), birthDate: day, village: z.enum(["female", "male"]), weekId: id, rid }), output: z.object({ childId: id, waitlisted: z.boolean() }), note: "Sign someone up for a week, or join its waitlist. Camp works out the age on the first day. In a `household` week a grown-up goes first. The app never fills in a name from IMAdventist. Payment, rides, shirts, family rooms and church questions stay on the camp website, and this request never records money as paid." }),
  chooseActivity: op({ method: "POST", path: "/family/children/:childId/activities", input: z.object({ childId: id, activityId: id, on: z.boolean() }), output: ok, note: "Pick or drop an activity. Grown-ups pick none." }),
  setPacked: op({ method: "PUT", path: "/family/children/:childId/packed", input: z.object({ childId: id, packed: z.array(z.string()) }), output: ok, note: "The packing checklist." }),
  setPickup: op({ method: "PUT", path: "/family/children/:childId/pickup", input: z.object({ childId: id, people: z.array(z.string().trim().min(3)).min(1, "Keep at least one person.").max(8) }), output: ok, note: "Who may take this child home." }),
  setPhotos: op({ method: "PUT", path: "/family/children/:childId/photos", input: z.object({ childId: id, choice: z.enum(["yes", "no"]), version: z.number().int() }), output: ok, note: "The answer to that version of the photo wording in `info`. Answer 409 `CONFLICT` when the wording has changed since. The wording needs a legal check before it is used." }),
  setStoreLimit: op({ method: "PUT", path: "/family/children/:childId/store-limit", input: z.object({ childId: id, cents: cents.min(0) }), output: ok, note: "Most the child can spend in a day: one of `storeLimits`." }),
  photos: op({ method: "GET", path: "/family/photos", input: none, output: z.object({ photos: z.array(z.object({ id, title: z.string(), image: z.string(), children: z.array(z.string()) })) }), note: "Pictures of a parent's own children that every family in the picture has said yes to." }),
  removePhoto: op({ method: "POST", path: "/family/photos/:photoId/remove", input: z.object({ photoId: id }), output: ok, note: "A family takes down a picture their child is in. It goes for every family at once." }),
  webLink: op({ method: "POST", path: "/web-link", input: z.object({ to: z.string().max(200).describe("A named destination: health:<childId>, pay:<childId>, store:<childId>, apply:<weekId>, home") }), output: z.object({ url: z.string(), expiresAt: z.string() }), note: "A short-lived link that works once and opens the camp website signed in. The health form is filled in and signed there, never in the app." }),

  threads: op({ unsaved: true, method: "GET", path: "/threads", input: none, output: z.object({ threads: z.array(threadSchema) }), note: "Messages between a family and camp. Staff get the ones their job answers. Camp does not keep who has read one." }),
  message: op({ unsaved: { to: "nurse" }, method: "POST", path: "/threads", input: z.object({ threadId: id.nullable(), childId: id.nullable().describe("The camper it is about. Needed to start a thread"), to: z.enum(threadDesks), body: z.string().trim().min(1, "Write a message first.").max(1000), rid }), output: ok, offline: true, note: "Start a thread, or answer one. Staff can start one with a camper's family. In an answer, `to` is the thread's own `to`." }),

  today: op({ method: "GET", path: "/staff/today", input: none, output: z.object({
    week: z.string(), day: z.string(), counts: z.object({ coming: z.number().int(), here: z.number().int(), home: z.number().int() }),
    plan: z.array(z.object({ id, time: z.string(), title: z.string(), now: z.boolean() })),
    todos: z.array(z.object({ id, title: z.string(), detail: z.string(), action: z.string(), icon: z.string(), link: z.string() })),
  }), note: "The camp day for staff. The app keeps this on the device, so a to-do never names a health matter." }),
  campers: op({ method: "GET", path: "/staff/campers", input: none, output: z.object({ campers: z.array(camperSchema) }), health: true, note: "This week's campers, each trimmed to what the staff member's job may see." }),
  arrival: op({ method: "GET", path: "/staff/campers/:camperId/medicines", input: z.object({ camperId: id }), output: z.object({ medicines: z.array(medicine.extend({ counted: z.boolean(), brought: z.number().int(), returned: z.boolean() })), countsSaved: z.number().int().describe("How many times a count was saved for this camper"), times: z.array(z.string()).describe("The times a medicine can be given, from camp's list") }), health: true, note: "Medicines to count in or hand back. Nurse and camp director only." }),
  countMedicines: op({ method: "PUT", path: "/staff/campers/:camperId/medicines", input: z.object({ camperId: id, counts: z.record(z.string(), z.number().int().min(0)), seen: z.number().int().describe("The `countsSaved` on the screen when they counted"), rid, doneAt }), output: ok, health: true, offline: true, note: "Count every listed medicine, before check-in. 0 means it was not brought. Refused with `CONFLICT` when `seen` is out of date, so a late count cannot undo a newer one." }),
  addMedicine: op({ method: "POST", path: "/staff/campers/:camperId/medicines", input: z.object({ camperId: id, name: z.string().trim().min(2, "Write the name of the medicine.").max(80), dose: z.string().trim().min(1, "Write the dose.").max(80), time: z.string().max(40).describe("One of `times`"), brought: z.number().int().min(1), rid, doneAt }), output: ok, health: true, offline: true, note: "Add a medicine the family brought that is not on the form. Before check-in this changes the form, so the parent signs it again. Nurse and camp director only." }),
  returnMedicines: op({ method: "POST", path: "/staff/campers/:camperId/medicines/returned", input: z.object({ camperId: id, medicineIds: z.array(id).min(1), rid, doneAt }), output: ok, health: true, offline: true, note: "Medicines handed back to the family, before check-out. Nurse and camp director only." }),
  checkIn: op({ method: "POST", path: "/staff/campers/:camperId/check-in", health: true, offline: true, note: "Arrival: every missing answer, all four health questions and the parent's typed name under camp's care statement. Refused while any medicine is not counted or the health form is not finished, whoever asks.", input: z.object({
    camperId: id, filledIn: z.object({ signature: z.string().trim().min(3).max(120).optional().describe("The parent's typed name for the health form"), activity: id.optional(), photo: z.object({ choice: z.enum(["yes", "no"]), version: z.number().int() }).optional() }), screening: z.array(z.boolean()).length(4), note: z.string().max(500), signature, careVersion: z.number().int().describe("The version of `wording.care` the parent read. Camp keeps it with the name"), rid, doneAt,
  }), output: ok }),
  checkOut: op({ method: "POST", path: "/staff/campers/:camperId/check-out", health: true, offline: true, note: "Going home. Refused when the person is not on the pickup list or a medicine has not been returned.", input: z.object({ camperId: id, who: z.string(), idChecked: z.literal(true, "Check their photo ID first."), signature, rid, doneAt }), output: ok }),
  undoArrival: op({ method: "POST", path: "/staff/campers/:camperId/undo", input: z.object({ camperId: id, step: z.enum(["checkIn", "checkOut"]) }), output: ok, note: "Undo a check-in or a check-out. Refused with `CONFLICT` when that was not the last step." }),
  round: op({ method: "GET", path: "/staff/medicines", input: none, output: z.object({ day, doses: z.array(z.object({ id, camperId: id, camper: z.string(), cabin: z.string(), medicine: z.string(), dose: z.string(), time: z.string(), asNeeded: z.boolean(), givenToday: z.number().int(), allergies: z.string().describe("Empty means it was not answered"), status: z.enum(["due", "given", "refused", "missed"]).describe("An as-needed medicine stays `due`"), when: z.string().describe("When the last dose that still counts was given, refused or missed. Never the time of an undo") })) }), health: true, note: "Medicines by time for one day, for campers who are checked in. Nurse and camp director only." }),
  recordDose: op({ method: "POST", path: "/staff/medicines/:doseId", input: z.object({ doseId: id, day: day.describe("The day the dose was for, from `round`"), seen: z.number().int().describe("The `givenToday` on the screen when it was tapped"), status: z.enum(["given", "refused", "missed", "due"]).describe("`due` undoes the last entry. The one before it counts again, with its own time"), rid, doneAt }), output: ok, health: true, offline: true, note: "Record one dose. The camper must be checked in, and `given` is refused until the medicine is counted. A dose already recorded that day is refused, and so is an as-needed one when `seen` is out of date, so two tablets cannot give it twice." }),
  care: op({ method: "GET", path: "/staff/care", input: none, output: z.object({
    uncounted: z.array(z.object({ camperId: id, camper: z.string(), cabin: z.string() })).describe("Medicines nobody has counted yet. Check-in waits for these"),
    notBrought: z.array(z.object({ camperId: id, camper: z.string(), medicine: z.string() })),
    changes: z.array(z.object({ id, camper: z.string(), text: z.string(), when: z.string() })),
    visits: z.array(z.object({ id, camper: z.string(), text: z.string(), care: z.string(), when: z.string(), by: z.string(), familyTold: z.boolean() })),
    careGiven: z.array(z.string()).describe("The choices for care given in the nurse log"),
  }), health: true, note: "Health changes from families and the nurse log. Nurse and camp director only." }),
  form: op({ method: "GET", path: "/staff/campers/:camperId/health", input: z.object({ camperId: id }), output: z.object({ camper: z.string(), form: healthForm, signed: z.string().nullable(), corrections: z.array(z.object({ id, by: z.string(), when: z.string() })) }), health: true, note: "The whole health form, with every answer. Nurse and camp director only. Camp records who opened it and when." }),
  correctForm: op({ method: "PUT", path: "/staff/campers/:camperId/health", input: z.object({ camperId: id, allergies: answer, food: answer, limits: answer }), output: ok, health: true, note: "Correct these three answers, sent together. Camp keeps who and when, and asks the family to check. Nurse and camp director only." }),
  addVisit: op({ method: "POST", path: "/staff/visits", input: z.object({ camperId: id, text: z.string().trim().min(3, "Write what happened.").max(1000), care: z.string().max(100).describe("One of `careGiven`"), familyTold: z.boolean().describe("The family has already been told. This sends them nothing"), rid, doneAt }), output: ok, health: true, offline: true, note: "Add to the nurse log. Refused once the camper has gone home." }),
  readChange: op({ method: "POST", path: "/staff/changes/:changeId/read", input: z.object({ changeId: id }), output: ok, health: true, note: "Mark a family's health change as read." }),
  incident: op({ method: "POST", path: "/staff/incidents", input: z.object({ kind: z.enum(incidentKinds), camperId: id.nullable().describe("Null for a staff member or visitor"), what: z.string().trim().min(5, "Write what happened.").max(2000), done: z.string().trim().min(2, "Write what was done.").max(1000), rid, doneAt }), output: ok, health: true, offline: true, note: "Any staff member can send one. The camp director gets a notice and an alert that say a report is ready, with no name and no details, and reads it with `incidents`." }),
  incidents: op({ method: "GET", path: "/staff/incidents", input: none, output: z.object({ reports: z.array(z.object({ id, kind: z.enum(incidentKinds), about: z.string().describe("The camper's short name. Empty for a staff member or visitor"), what: z.string(), done: z.string(), by: z.string(), when: z.string(), read: z.boolean().describe("The camp director has read it") })) }), health: true, note: "This week's incident reports, newest first. The camp director gets every one. Anyone else gets only the ones they sent." }),
  readIncident: op({ method: "POST", path: "/staff/incidents/:reportId/read", input: z.object({ reportId: id }), output: ok, health: true, note: "Mark a report as read. When none is left unread, the director's notices about reports are marked read too. Camp director only." }),
  behaviorNote: op({ method: "POST", path: "/staff/behavior-notes", input: z.object({ camperId: id, text: z.string().trim().min(5, "Write what you saw.").max(1000), rid, doneAt }), output: ok, health: true, offline: true, note: "Counselors, the nurse and the camp director. Write only: the app never shows these again. The camp director and nurse read them in the camp system." }),
};
export type CampContract = typeof campContract;
