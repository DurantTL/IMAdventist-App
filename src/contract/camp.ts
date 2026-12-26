import { z } from "zod";
import { op } from "./core";
import { signature } from "./events";

/** What the app needs from the Camp Heritage camp system. Days are YYYY-MM-DD. Money is whole cents. */

const id = z.string().min(1).max(100);
const rid = z.string().min(8).max(60);
const cents = z.number().int();
const ok = z.object({ ok: z.literal(true) });
const none = z.object({});

export const campRoles = ["director", "office", "nurse", "counselor", "kitchen", "store"] as const;
export type CampRole = (typeof campRoles)[number];

export const weekSchema = z.object({
  id, name: z.string(), ages: z.string(), minAge: z.number().int(), maxAge: z.number().int(), startsOn: z.string(), endsOn: z.string(),
  seatsLeft: z.number().int(), open: z.boolean(), text: z.string(),
});
export type Week = z.infer<typeof weekSchema>;

const activity = z.object({ id, name: z.string(), rule: z.string(), minAge: z.number().int(), seatsLeft: z.number().int() });

export const childSchema = z.object({
  id, first: z.string(), name: z.string(), age: z.number().int(),
  week: weekSchema.pick({ id: true, name: true, startsOn: true, endsOn: true }).nullable(),
  waitlisted: z.boolean(), cabin: z.string(), stage: z.enum(["none", "before", "at", "after"]),
  steps: z.array(z.object({ key: z.enum(["signup", "health", "activities", "photo"]), title: z.string(), detail: z.string(), done: z.boolean() })),
  activityIds: z.array(id), packed: z.array(z.string()), pickup: z.array(z.string()),
  photos: z.enum(["yes", "no", "unanswered"]), storeCents: cents, dailyLimitCents: cents.describe("0 means no limit"),
  purchases: z.array(z.object({ id, item: z.string(), cents, when: z.string() })),
  updates: z.array(z.object({ id, text: z.string(), when: z.string() })).describe("Arrived, went home and other plain updates. Never health details."),
  owedCents: cents,
});
export type CampChild = z.infer<typeof childSchema>;

const medicine = z.object({ id, name: z.string(), dose: z.string(), time: z.string() });
export const healthForm = z.object({
  allergies: z.string().max(500), food: z.string().max(500), limits: z.string().max(500), doNotGive: z.string().max(500),
  tetanus: z.string().max(60), insurance: z.string().max(200), notes: z.string().max(1000),
  medicines: z.array(medicine).max(12),
});
export type HealthForm = z.infer<typeof healthForm>;

export const threadSchema = z.object({
  id, with: z.string(), to: z.enum(["office", "nurse"]).describe("Who at camp answers it"), about: z.string(), unread: z.boolean(),
  messages: z.array(z.object({ id, mine: z.boolean(), author: z.string(), body: z.string(), when: z.string() })),
});
export type Thread = z.infer<typeof threadSchema>;

export const camperSchema = z.object({
  id, name: z.string(), age: z.number().int(), cabin: z.string(), status: z.enum(["coming", "here", "home"]),
  arrived: z.string().nullable(), leftWith: z.string().nullable(),
  missing: z.array(z.string()), medicines: z.number().int().describe("How many, never which"),
  pickup: z.array(z.string()),
  care: z.object({ allergies: z.string(), food: z.string(), limits: z.string() }).nullable().describe("Null for a role that may not see it"),
});
export type Camper = z.infer<typeof camperSchema>;

export const screeningQuestions = ["Fever, cough or sore throat this week?", "Stomach sickness in the last two days?", "Rash, lice or open sores?", "Near anyone with a contagious illness?"];

export const campContract = {
  me: op({ method: "GET", path: "/me", input: none, output: z.object({ id, name: z.string(), family: z.boolean(), role: z.enum(campRoles).nullable() }), note: "Whether this person has a camp family account, and their camp job if any." }),
  info: op({ method: "GET", path: "/info", input: none, open: true, note: "Public camp information.", output: z.object({
    about: z.string(), phone: z.string(), address: z.string(), weeks: z.array(weekSchema), activities: z.array(activity),
    packing: z.array(z.string()), day: z.array(z.object({ time: z.string(), title: z.string() })),
  }) }),

  children: op({ method: "GET", path: "/family/children", input: none, output: z.object({ children: z.array(childSchema) }), note: "A parent's own children at camp. No health details." }),
  signUp: op({ method: "POST", path: "/family/sign-ups", input: z.object({ childId: id.nullable(), first: z.string().trim().max(60), last: z.string().trim().max(60), age: z.number().int().min(4).max(99), village: z.enum(["female", "male"]), weekId: id, rid }), output: z.object({ childId: id, waitlisted: z.boolean() }), note: "Sign a child up for a week, or join its waitlist. Payment happens on the camp website." }),
  chooseActivity: op({ method: "POST", path: "/family/children/:childId/activities", input: z.object({ childId: id, activityId: id, on: z.boolean() }), output: ok, note: "Pick or drop an activity." }),
  setPacked: op({ method: "PUT", path: "/family/children/:childId/packed", input: z.object({ childId: id, packed: z.array(z.string()) }), output: ok, note: "The packing checklist." }),
  setPickup: op({ method: "PUT", path: "/family/children/:childId/pickup", input: z.object({ childId: id, people: z.array(z.string().trim().min(3)).min(1, "Keep at least one person.").max(8) }), output: ok, note: "Who may take this child home." }),
  setPhotos: op({ method: "PUT", path: "/family/children/:childId/photos", input: z.object({ childId: id, choice: z.enum(["yes", "no"]) }), output: ok, note: "The photo release. The wording comes from camp after a legal check." }),
  setStoreLimit: op({ method: "PUT", path: "/family/children/:childId/store-limit", input: z.object({ childId: id, cents: cents.min(0) }), output: ok, note: "Most the child can spend in a day." }),
  health: op({ method: "GET", path: "/family/children/:childId/health", input: z.object({ childId: id }), output: z.object({ form: healthForm, signed: z.string().nullable() }), health: true, note: "The camp health form, for the child's own parent." }),
  saveHealth: op({ method: "PUT", path: "/family/children/:childId/health", input: z.object({ childId: id, form: healthForm, signature }), output: ok, health: true, note: "Save and sign the health form. It stays in the camp system." }),
  photos: op({ method: "GET", path: "/family/photos", input: none, output: z.object({ photos: z.array(z.object({ id, title: z.string(), image: z.string(), children: z.array(z.string()) })) }), note: "Pictures of a parent's own children that every family in the picture has said yes to." }),
  webLink: op({ method: "POST", path: "/web-link", input: z.object({ to: z.string().max(200).describe("A named destination: pay:<childId>, store:<childId>, home") }), output: z.object({ url: z.string(), expiresAt: z.string() }), note: "A short-lived link that works once and opens the camp website signed in." }),

  threads: op({ unsaved: true, method: "GET", path: "/threads", input: none, output: z.object({ threads: z.array(threadSchema) }), note: "Messages between a family and camp. Staff get the ones their job answers." }),
  message: op({ unsaved: { to: "nurse" }, method: "POST", path: "/threads", input: z.object({ threadId: id.nullable(), childId: id.nullable(), to: z.enum(["office", "nurse"]), body: z.string().trim().min(1, "Write a message first.").max(2000), rid }), output: ok, offline: true, note: "Start a thread, or answer one. In an answer, `to` is the thread's own `to`." }),

  today: op({ method: "GET", path: "/staff/today", input: none, output: z.object({
    week: z.string(), day: z.string(), counts: z.object({ coming: z.number().int(), here: z.number().int(), home: z.number().int() }),
    plan: z.array(z.object({ id, time: z.string(), title: z.string(), now: z.boolean() })),
    todos: z.array(z.object({ id, title: z.string(), detail: z.string(), action: z.string(), icon: z.string(), link: z.string() })),
  }), note: "The camp day for staff." }),
  campers: op({ method: "GET", path: "/staff/campers", input: none, output: z.object({ campers: z.array(camperSchema) }), health: true, note: "This week's campers, each trimmed to what the staff member's job may see." }),
  arrival: op({ method: "GET", path: "/staff/campers/:camperId/medicines", input: z.object({ camperId: id }), output: z.object({ medicines: z.array(medicine.extend({ brought: z.number().int(), returned: z.boolean() })) }), health: true, note: "Medicines to count in or hand back. Nurse and camp director only." }),
  countMedicines: op({ method: "PUT", path: "/staff/campers/:camperId/medicines", input: z.object({ camperId: id, counts: z.record(z.string(), z.number().int().min(0)), rid }), output: ok, health: true, offline: true, note: "Count medicines in after arrival, when the office checked the camper in. 0 means it was not brought." }),
  checkIn: op({ method: "POST", path: "/staff/campers/:camperId/check-in", health: true, offline: true, note: "Arrival: missing answers, medicine counts, screening and the parent's signature.", input: z.object({
    camperId: id, filledIn: z.record(z.string(), z.string()), counts: z.record(z.string(), z.number().int().min(0)).nullable().describe("Null when this job may not see medicines; the nurse counts them after"),
    screening: z.array(z.boolean()).length(4), note: z.string().max(500), signature, rid,
  }), output: ok }),
  checkOut: op({ method: "POST", path: "/staff/campers/:camperId/check-out", health: true, offline: true, note: "Going home. Refused when the person is not on the pickup list or a medicine has not been returned.", input: z.object({ camperId: id, who: z.string(), idChecked: z.literal(true, "Check their photo ID first."), returned: z.array(id), signature, rid }), output: ok }),
  undoArrival: op({ method: "POST", path: "/staff/campers/:camperId/undo", input: z.object({ camperId: id }), output: ok, note: "Undo the last check-in or check-out." }),
  round: op({ method: "GET", path: "/staff/medicines", input: none, output: z.object({ doses: z.array(z.object({ id, camperId: id, camper: z.string(), cabin: z.string(), medicine: z.string(), dose: z.string(), time: z.string(), allergies: z.string(), status: z.enum(["due", "given", "refused", "missed"]), when: z.string() })) }), health: true, note: "Today's medicines by time. Nurse and camp director only." }),
  recordDose: op({ method: "POST", path: "/staff/medicines/:doseId", input: z.object({ doseId: id, status: z.enum(["given", "refused", "missed", "due"]).describe("`due` undoes the last entry"), rid }), output: ok, health: true, offline: true, note: "Record one dose. A dose already recorded today is refused, so two tablets cannot give it twice." }),
  care: op({ method: "GET", path: "/staff/care", input: none, output: z.object({
    uncounted: z.array(z.object({ camperId: id, camper: z.string(), cabin: z.string() })).describe("Here, with medicines nobody has counted yet"),
    notBrought: z.array(z.object({ camperId: id, camper: z.string(), medicine: z.string() })),
    changes: z.array(z.object({ id, camper: z.string(), text: z.string(), when: z.string() })),
    visits: z.array(z.object({ id, camper: z.string(), text: z.string(), care: z.string(), when: z.string(), by: z.string(), familyTold: z.boolean() })),
  }), health: true, note: "Health changes from families and the nurse log. Nurse and camp director only." }),
  addVisit: op({ method: "POST", path: "/staff/visits", input: z.object({ camperId: id, text: z.string().trim().min(3, "Write what happened.").max(1000), care: z.string().max(100), tellFamily: z.boolean(), rid }), output: ok, health: true, offline: true, note: "Add to the nurse log." }),
  readChange: op({ method: "POST", path: "/staff/changes/:changeId/read", input: z.object({ changeId: id }), output: ok, health: true, note: "Mark a family's health change as read." }),
  incident: op({ method: "POST", path: "/staff/incidents", input: z.object({ who: z.string().trim().min(2, "Say who it was about.").max(120), what: z.string().trim().min(5, "Write what happened.").max(2000), done: z.string().max(1000), rid }), output: ok, health: true, offline: true, note: "Any staff member can send one. The camp director reads them." }),
};
export type CampContract = typeof campContract;
