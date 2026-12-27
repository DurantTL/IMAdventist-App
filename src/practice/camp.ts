import { campContract, type incidentKinds, type CampContract, type Camper, type CampRole, type HealthField, type ThreadDesk } from "@/contract/camp";
import type { Handlers } from "@/contract/core";
import { ageOn, shortDay } from "@/ui/when";
import { people, personById } from "./accounts";
import { alertTo, clock, newId, no, PracticeSystem, takeBack, type Done, type Notice } from "./system";

type Med = { id: string; name: string; dose: string; time: string; reason: string; how: string; started: string; brought: number; counted: boolean; returned: boolean; status: "due" | "given" | "refused" | "missed"; when: string; times: string[] };
type Kid = {
  id: string; parent: string; first: string; last: string; born: string; village: "female" | "male"; weekId: string | null; wait: boolean; cabin: string; arrived: string | null; leftWith: string | null; left: string | null;
  acts: string[]; packed: string[]; pickup: string[]; photos: "yes" | "no" | "unanswered"; store: number; limit: number; purchases: { id: string; item: string; cents: number; when: string }[]; updates: { id: string; text: string; when: string }[];
  owed: number; form: Record<HealthField, string>; history: string; doNotGive: string; tetanus: string; fixes: { id: string; by: string; when: string }[]; check: boolean; meds: Med[]; counts: number; formDone: boolean; signed: string | null; careVersion: number | null;
};
const D = 86_400_000;
const day = (offset: number) => { const d = new Date(Date.now() + offset * D); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** A made-up birthday, a hundred days ago, that gives this age. */
const bornFor = (age: number) => { const d = day(-100); return `${Number(d.slice(0, 4)) - age}-${d.slice(5) === "02-29" ? "02-28" : d.slice(5)}`; };
const AS_NEEDED = "As needed";

export function seedCamp() {
  const week = (id: string, name: string, ages: string, minAge: number, maxAge: number, start: number, length: number, female: number, male: number, text: string, more: { how?: "app" | "website"; household?: boolean } = {}) => ({ id, name, ages, minAge, maxAge, startsOn: day(start), endsOn: day(start + length), seats: { female, male }, open: start > 0, text, how: more.how ?? "app" as const, household: !!more.household });
  // Practice always lands on the first day of Junior 1, so check-in can be tried any time.
  const weeks = [
    week("jr1", "Junior 1 Camp", "10 to 12", 10, 12, 0, 6, 30, 30, "The first junior week of the summer."),
    week("jr2", "Junior 2 Camp", "10 to 12", 10, 12, 7, 6, 0, 0, "A second week for the same ages."),
    week("cub", "Cub Camp", "7 to 9", 7, 9, 14, 6, 24, 24, "For the youngest campers, many of them away from home for the first time."),
    week("teen", "Teen Camp", "13 to 17", 13, 17, 35, 6, 30, 30, "The main teen week."),
    week("lead", "Leadership Camp", "15 to 17", 15, 17, 28, 6, 8, 8, "Teens apply for this one.", { how: "website" }),
    week("family", "Family Camp", "All ages", 4, 99, 21, 7, 15, 15, "Parents and children come together.", { household: true }),
  ];
  const activities = [["ski", "Skiing and wakeboarding", "Ages 10 and up", 10, 6], ["climb", "Climbing wall", "Ages 10 and up", 10, 5], ["archery", "Archery", "Ages 9 and up", 9, 6], ["raft", "Rafting", "Ages 12 and up", 12, 3], ["craft", "Nature crafts", "All ages", 0, 10]].map(([id, name, rule, minAge, seats]) => ({ id: id as string, name: name as string, rule: rule as string, minAge: minAge as number, seats: seats as number }));
  const med = (id: string, name: string, dose: string, time: string, brought = 0): Med => ({ id, name, dose, time, reason: "Sample reason", how: "By mouth", started: "Last year", brought, counted: brought > 0, returned: false, status: "due", when: "", times: [] });
  const kid = (id: string, first: string, last: string, age: number, cabin: string, village: Kid["village"], more: Partial<Kid> & { care?: Partial<Kid["form"]> } = {}): Kid => {
    const { care, ...rest } = more; const parent = `Sample parent of ${first}`;
    return { id, parent, first, last, born: bornFor(age), village, cabin, weekId: "jr1", wait: false, arrived: null, leftWith: null, left: null, acts: ["craft"], packed: [], pickup: [parent], photos: "yes", store: 1000, limit: 0, purchases: [], updates: [], owed: 0, meds: [], signed: "Last week", careVersion: null, formDone: true, check: false, counts: 0, fixes: [], history: "None", doNotGive: "None", tetanus: "June 2024 (sample)",
      form: { allergies: "None", food: "None", limits: "None", ...care }, ...rest };
  };
  return {
    done: [] as Done,
    weeks, activities,
    kids: [
      kid("riley", "Riley", "Reed", 11, "Cabin 3", "female", { parent: "morgan", pickup: ["Morgan Reed", "Alex Reed"], acts: ["ski"], store: 2000, meds: [med("m1", "Allergy tablet", "1 tablet", "8:00 AM")], care: { allergies: "Peanuts", food: "No peanuts" }, doNotGive: "Ibuprofen", history: "Carries an inhaler", signed: null }),
      kid("jordan", "Jordan", "Reed", 7, "", "male", { parent: "morgan", pickup: ["Morgan Reed"], weekId: null, acts: [], store: 0, photos: "unanswered", signed: null, formDone: false, form: { allergies: "", food: "", limits: "" }, history: "", doNotGive: "", tetanus: "" }),
      kid("harper", "Harper", "Vale", 11, "Cabin 3", "female", { photos: "no", owed: 25000, meds: [med("m2", "Vitamin D", "1 chewable", "8:00 AM"), med("m3", "Inhaler", "2 puffs", "12:00 PM")] }),
      kid("quinn", "Quinn", "Tate", 12, "Cabin 3", "female", { care: { allergies: "Bee stings", limits: "" }, history: "Epinephrine pen goes in the nurse bag", tetanus: "", signed: null, formDone: false }),
      kid("nova", "Nova", "Pell", 10, "Cabin 4", "male", { arrived: "1:42 PM", meds: [med("m4", "Antibiotic", "5 mL", "6:00 PM", 1)] }),
      kid("avery", "Avery", "Kent", 12, "Cabin 4", "male", { arrived: "1:50 PM", meds: [med("m5", "Pain reliever", "1 tablet", AS_NEEDED, 10)] }),
      kid("rowan", "Rowan", "Bell", 12, "Cabin 4", "male", { care: { allergies: "Dairy", food: "Dairy free" }, acts: [] }),
      kid("emerson", "Emerson", "Lane", 11, "Cabin 5", "male", {}),
      kid("sky", "Sky", "Moss", 12, "Cabin 5", "male", { care: { limits: "No deep water swimming" }, photos: "unanswered" }),
    ],
    threads: [
      { id: "t1", family: "Sample parent of Harper", about: "Harper", to: "office" as ThreadDesk, messages: [{ id: "x1", by: "Sample parent of Harper", family: true, body: "Can Harper call home on Wednesday?", when: "This morning" }] },
      { id: "t2", family: "Sample parent of Quinn", about: "Quinn", to: "office" as ThreadDesk, messages: [{ id: "x2", by: "Sample parent of Quinn", family: true, body: "We forgot the sleeping bag. Can we drop it off?", when: "This morning" }] },
    ],
    changes: [{ id: "c1", camper: "Riley R.", text: "New inhaler dose since sign-up.", when: "Yesterday", read: false }],
    visits: [{ id: "v1", camper: "Nova P.", text: "Scraped knee on the trail. Cleaned and covered.", care: "Bandage", when: "2:30 PM", by: "Noel Example", familyTold: true }],
    incidents: [] as { id: string; kind: string; camper: string; what: string; done: string; by: string; at: string; read?: boolean }[],
    notes: [] as { id: string; camper: string; text: string; by: string; at: string }[],
    opened: [] as { camper: string; by: string; at: string }[],
    news: [{ id: "nw1", title: "Check-in starts at 2:00 PM", text: "Come to the lodge first. Forms finished at home use the fast lane.", when: "Today", weekId: null as string | null }, { id: "nw3", title: "Closing program is Sunday at 9:00 AM", text: "Families are welcome in the lodge.", when: "Today", weekId: "jr1" as string | null }, { id: "nw2", title: "Write to your camper", text: "Drop letters at the office on arrival day and camp hands them out through the week.", when: "Yesterday", weekId: null as string | null }],
    notices: [{ id: "cn1", to: "morgan", text: "Camp starts today. See what is left to do.", at: Date.now() - 3 * 3_600_000, read: false, link: "/camp", about: "cn1" }] as Notice[],
    photos: [{ id: "ph1", title: "Evening on the lake", image: "sunset", kids: ["riley"] }, { id: "ph2", title: "Canoe dock", image: "dock", kids: ["riley", "avery"] }, { id: "ph3", title: "Trail walk", image: "nature", kids: ["harper", "riley"] }],
  };
}
export type CampDb = ReturnType<typeof seedCamp>;

const PLAN = [["7:30 AM", "Flag raising", 7.5], ["8:00 AM", "Breakfast and morning medicines", 8], ["9:30 AM", "Cabin activities", 9.5], ["12:00 PM", "Lunch", 12], ["2:00 PM", "Lake and activities", 14], ["5:30 PM", "Supper", 17.5], ["8:00 PM", "Campfire", 20]] as const;
const PACKING = ["Bible", "Water bottle", "Bedding", "Jacket", "Closed-toe shoes", "Swimsuit and towel", "Flashlight"];
const STORE_LIMITS = [0, 300, 500, 1000], ACTIVITY_LIMIT = 2;
const CARE_GIVEN = ["Rest", "Bandage", "Ice", "Medicine", "Called the family"];
/** The times a medicine can be given. */
const TIMES = ["8:00 AM", "12:00 PM", "6:00 PM", "9:00 PM", AS_NEEDED];
const CARE = { version: 1, text: "I give camp permission to care for {camper}, and to get emergency treatment for {camper} if I can't be reached. This is sample wording for practice." };
const SIGN_AGAIN = "Parent signature on the health form";
const PHOTO = { version: 1, text: "May camp share pictures of {camper} with families in the same picture? Nothing is ever public. This is sample wording for practice." };
const HEALTH = "Only your family, the camp nurse and the camp director see the whole form. This is sample wording for practice.";
const ok = { ok: true as const };
const short = (k: Kid) => `${k.first} ${k.last[0]}.`;
const timeValue = (t: string) => Date.parse(`2000-01-01 ${t}`);

function handlers(db: CampDb): Handlers<CampContract> {
  const me = (id: string | null) => personById(id) ?? no("Sign in first.", "SIGN_IN_REQUIRED", 401);
  const staff = (id: string | null, ...roles: CampRole[]) => { const p = me(id); if (!p.camp || (roles.length && !roles.includes(p.camp))) no("Your camp job can’t open this.", "NOT_ALLOWED", 403); return { ...p, camp: p.camp! }; };
  const NURSE: CampRole[] = ["director", "nurse"];
  const DESK: CampRole[] = ["director", "nurse", "office"];
  const mine = (id: string | null, childId: string) => { me(id); return db.kids.find((k) => k.id === childId && k.parent === id) ?? no("That child was not found.", "NOT_FOUND", 404); };
  const camper = (camperId: string) => db.kids.find((k) => k.id === camperId && k.weekId === "jr1" && !k.wait) ?? no("That camper was not found.", "NOT_FOUND", 404);
  const here = () => db.kids.filter((k) => k.weekId === "jr1" && !k.wait);
  const taken = (w: string, v: Kid["village"]) => db.kids.filter((k) => k.weekId === w && k.village === v && !k.wait).length;
  const weekView = (w: CampDb["weeks"][number]) => ({ ...w, seatsLeft: { female: Math.max(0, w.seats.female - taken(w.id, "female")), male: Math.max(0, w.seats.male - taken(w.id, "male")) } });
  const seats = (a: string, w: string | null) => db.activities.find((x) => x.id === a)!.seats - db.kids.filter((k) => k.weekId === w && k.acts.includes(a)).length;
  const status = (k: Kid) => (k.left ? "home" as const : k.arrived ? "here" as const : "coming" as const);
  /** Puts a line in the bell list of everyone with one of these camp jobs, but not of whoever caused it. It says that something is new, never who or what it is about. */
  const alert = (from: string, jobs: CampRole[], text: string, link: string, about?: string) => alertTo(db.notices, from, people.filter((p) => p.camp && jobs.includes(p.camp)).map((p) => p.id), text, link, about);
  const tell = (k: Kid, text: string) => k.updates.unshift({ id: newId("u"), text, when: clock() });

  /** The bell of the family of this camper. No camper is named: a family may have several, and the list is kept on the phone. */
  const alertFamily = (k: Kid, text: string, about: string) => alertTo(db.notices, null, [k.parent], text, `/camp/child/${k.id}`, `${about}:${k.id}`);
  /** Replaces an alert that was wrong. A family that already read it still hears of the correction. */
  const corrected = (k: Kid, about: string, text: string) => { takeBack(db.notices, `${about}:${k.id}`); alertFamily(k, text, about); };
  /** For the nurse and camp director. It never says that it is about health. */
  const alertCare = (from: string, about: string) => alert(from, NURSE, "There is something new to look at for a camper.", "/care", about);
  /** A message with camp: the family hears of an answer, and the camp desk that answers hears of a question. The director answers any of them. */
  const wrote = (p: { id: string; camp: CampRole | null }, to: ThreadDesk, family: string) => (p.camp
    ? alertTo(db.notices, p.id, people.filter((x) => x.family && x.name === family).map((x) => x.id), "Camp sent you a message.", "/camp/messages")
    : alert(p.id, [to, "director"], "A family sent camp a message.", "/camp/messages"));
  const deskLink = (k: Kid) => `/arrive/${k.id}`;

  const held = (k: Kid) => k.meds.filter((m) => m.brought > 0 && !m.returned);
  const toCount = (k: Kid) => k.meds.filter((m) => !m.counted);
  const age = (k: Kid) => ageOn(k.born, db.weeks.find((w) => w.id === k.weekId)?.startsOn ?? day(0));

  const grownUp = (k: Kid) => age(k) >= 18;
  const missing = (k: Kid): Camper["missing"] => [
    ...(!k.formDone ? [{ key: "form" as const, title: "Health form not finished" }] : !k.signed ? [{ key: "signature" as const, title: SIGN_AGAIN }] : []),
    ...(!k.acts.length && !grownUp(k) ? [{ key: "activity" as const, title: "Activity" }] : []),
    ...(k.photos === "unanswered" ? [{ key: "photo" as const, title: "Photo choice" }] : []),
  ];
  const join = (k: Kid, activityId: string) => {
    const a = db.activities.find((x) => x.id === activityId) ?? no("That activity was not found.");
    if (grownUp(k)) no("Grown-ups don’t pick activities.");
    if (k.acts.includes(a.id)) return;
    if (age(k) < a.minAge) no(`${a.name} is for ${a.rule.toLowerCase()}.`);
    if (k.acts.length >= ACTIVITY_LIMIT) no(`Pick up to ${ACTIVITY_LIMIT}. Drop one first.`);
    if (seats(a.id, k.weekId) <= 0) no(`${a.name} is full.`);
    k.acts.push(a.id);
  };
  /** Everything on the form that is not one of the three answers camp can correct. */
  const sections = (k: Kid) => {
    const f = (text: string) => (k.formDone ? text : "");
    return [
      { title: "Health history", answers: [{ question: "Conditions, past illness or surgery", answer: k.history }, { question: "Medicines camp should not give", answer: k.doNotGive }] },
      { title: "Parents and backup contacts", answers: [{ question: "Parent", answer: `${personById(k.parent)?.name ?? k.parent}, (515) 555-0142` }, { question: "Backup contact", answer: f("Sample Grandparent, (515) 555-0143") }] },
      { title: "Insurance", answers: [{ question: "Company", answer: f("Sample Health Plan") }, { question: "Member number", answer: f("SAMPLE-0001") }] },
      { title: "Immunizations", answers: [{ question: "Up to date for school", answer: f("Yes") }, { question: "Last tetanus shot", answer: k.tetanus }] },
      { title: "Agreements", answers: [{ question: "Camp may give the medicines listed", answer: f("Yes") }, { question: "The answers are complete and true", answer: f("Yes") }] },
    ];
  };

  return {
    me: (id) => { const p = me(id); return { id: p.id, name: p.name, family: p.family, role: p.camp, healthOff: false }; },
    info: () => ({ about: "Camp Heritage is a lakeside camp for summer weeks, retreats and church events.", phone: "(515) 555-0199", address: "Camp Heritage, on the lake", weeks: db.weeks.map(weekView), activities: db.activities.map((a) => ({ ...a, seatsLeft: Object.fromEntries(db.weeks.map((w) => [w.id, Math.max(0, seats(a.id, w.id))])) })), packing: PACKING, day: PLAN.map(([time, title]) => ({ time, title })), storeLimits: STORE_LIMITS, wording: { photo: PHOTO, care: CARE, health: HEALTH } }),
    news: (id) => { me(id); const weeks = db.kids.filter((k) => k.parent === id && !k.wait).map((k) => k.weekId); return { news: db.news.filter((n) => !n.weekId || weeks.includes(n.weekId)).map(({ weekId, ...n }) => ({ ...n, week: db.weeks.find((w) => w.id === weekId)?.name ?? "" })) }; },
    notices: (id) => ({ notices: db.notices.filter((n) => n.to === me(id).id).map((n) => ({ ...n, at: new Date(n.at).toISOString() })) }),
    readNotices: (id) => { for (const n of db.notices) if (n.to === id) n.read = true; return ok; },
    saveDevice: () => ok,
    children: (id) => ({ children: db.kids.filter((k) => k.parent === me(id).id).map((k) => {
      const w = db.weeks.find((x) => x.id === k.weekId) ?? null;
      return { id: k.id, first: k.first, name: `${k.first} ${k.last}`, age: age(k), grownUp: grownUp(k), picture: "", week: w, waitlisted: k.wait, cabin: k.cabin, stage: !w || k.wait ? "none" as const : k.left ? "after" as const : k.arrived ? "at" as const : "before" as const,
        steps: [
          { key: "signup" as const, title: "Sign up", detail: w ? w.name : "Pick a week", done: !!w },
          { key: "health" as const, title: "Finish the health form", detail: k.check ? "Please check it on the camp website" : k.signed ? "Finished" : "On the camp website", done: !!k.signed && !k.check },
          ...(grownUp(k) ? [] : [{ key: "activities" as const, title: "Pick activities", detail: k.acts.length ? `${k.acts.length} picked` : "Choose below", done: k.acts.length > 0 }]),
          { key: "photo" as const, title: "Photo choice", detail: k.photos === "unanswered" ? "Yes or no" : k.photos === "yes" ? "Photos on" : "Photos off", done: k.photos !== "unanswered" },
        ],
        activityIds: k.acts, activityLimit: grownUp(k) ? 0 : ACTIVITY_LIMIT, packed: k.packed, pickup: k.pickup, photos: k.photos, storeCents: k.store, dailyLimitCents: k.limit, purchases: k.purchases, updates: k.updates, owedCents: k.owed };
    }) }),
    signUp: (id, v) => {
      const p = me(id); if (!p.family) no("Set up a camp family account first.", "NOT_ALLOWED", 403);
      const w = db.weeks.find((x) => x.id === v.weekId) ?? no("That week was not found.", "NOT_FOUND", 404);
      let k = v.childId ? mine(id, v.childId) : null;
      if (k?.weekId) no(`${k.first} is already signed up. Call camp to change weeks.`);
      if (!k && (!v.first || !v.last)) no("Add their first and last name.");
      if (!w.open) no("Sign-up for that week is closed.");
      if (w.how !== "app") no("Apply for that week on the camp website.", "USE_WEBSITE", 409);
      const years = ageOn(v.birthDate, w.startsOn);
      if (years < w.minAge || years > w.maxAge) no(`${w.name} is for ages ${w.ages}.`);
      if (w.household && years < 18 && !db.kids.some((x) => x.parent === p.id && x.weekId === w.id && grownUp(x))) no("Sign up a grown-up for this week first. Then add the children.");
      if (!k) { k = { ...structuredClone(db.kids.find((x) => x.id === "jordan")!), id: newId("k"), parent: p.id, first: v.first, last: v.last, acts: [], packed: [], pickup: [p.name], purchases: [], updates: [], meds: [], photos: "unanswered", signed: null, weekId: null }; db.kids.push(k); }
      const full = taken(w.id, v.village) >= w.seats[v.village]; alert(p.id, ["director", "office"], full ? `Someone joined the waitlist for ${w.name}.` : `New sign-ups for ${w.name}.`, "/"); Object.assign(k, { born: v.birthDate, village: v.village, weekId: w.id, wait: full });
      return { childId: k.id, waitlisted: full };
    },
    chooseActivity: (id, v) => {
      const k = mine(id, v.childId); if (!v.on) { k.acts = k.acts.filter((a) => a !== v.activityId); return ok; }
      join(k, v.activityId); return ok;
    },
    setPacked: (id, v) => { mine(id, v.childId).packed = v.packed; return ok; },
    setPickup: (id, v) => {
      const k = mine(id, v.childId), same = k.pickup.length === v.people.length && k.pickup.every((x) => v.people.includes(x)); k.pickup = v.people;
      if (!same && here().includes(k) && status(k) !== "home") alert(id!, DESK, "A family changed who may pick up their camper.", deskLink(k)); return ok;
    },
    setPhotos: (id, v) => { if (v.version !== PHOTO.version) no("The photo wording has changed. Read it again.", "CONFLICT", 409); const k = mine(id, v.childId), before = k.photos; k.photos = v.choice; if (before !== "unanswered" && before !== v.choice && here().includes(k)) alert(id!, ["director", "office"], "A family changed their photo choice.", deskLink(k)); return ok; },
    setStoreLimit: (id, v) => { if (!STORE_LIMITS.includes(v.cents)) no("Choose a limit from the list."); mine(id, v.childId).limit = v.cents; return ok; },
    // A picture shows only when every child in it has a yes.
    photos: (id) => { const own = db.kids.filter((k) => k.parent === me(id).id); return { photos: db.photos.filter((p) => p.kids.some((k) => own.some((o) => o.id === k)) && p.kids.every((k) => db.kids.find((x) => x.id === k)?.photos === "yes")).map((p) => ({ id: p.id, title: p.title, image: p.image, children: own.filter((o) => p.kids.includes(o.id)).map((o) => o.first) })) }; },
    removePhoto: (id, { photoId }) => { me(id); const p = db.photos.find((x) => x.id === photoId && x.kids.some((k) => db.kids.find((y) => y.id === k)?.parent === id)) ?? no("That picture was not found.", "NOT_FOUND", 404); db.photos = db.photos.filter((x) => x !== p); return ok; },
    webLink: (id, { to }) => { me(id); const [kind, about] = to.split(":"); if (!/^(health|pay|store|apply):.|^home$/.test(to) || (kind === "apply" && !db.weeks.some((w) => w.id === about))) no("That page was not found.", "NOT_FOUND", 404); if (about && kind !== "apply") mine(id, about); return { url: `https://example.org/practice-camp?to=${encodeURIComponent(to)}`, expiresAt: new Date(Date.now() + 60_000).toISOString() }; },
    threads: (id) => {
      const p = me(id); const role = p.camp; const list = role ? db.threads.filter((t) => role === "director" || t.to === role) : db.threads.filter((t) => t.family === p.name);
      return { threads: list.map((t) => ({ id: t.id, with: role ? t.family : { office: "Camp office", nurse: "Camp nurse", director: "Camp director" }[t.to], to: t.to, about: t.about, messages: t.messages.map((m) => ({ id: m.id, mine: role ? !m.family : m.family, author: m.by, body: m.body, when: m.when })) })) };
    },
    message: (id, v) => {
      const p = me(id); const row = { id: newId("x"), by: p.name, family: !p.camp, body: v.body, when: clock() };
      if (v.threadId) { const t = db.threads.find((x) => x.id === v.threadId && (p.camp ? p.camp === "director" || x.to === p.camp : x.family === p.name)) ?? no("That conversation was not found.", "NOT_FOUND", 404); t.messages.push(row); wrote(p, t.to, t.family); return ok; }
      if (!v.childId) no("Choose who it is about.");
      if (p.camp) {
        if (p.camp !== "director" && p.camp !== v.to) no("Your camp job can’t write to families here.", "NOT_ALLOWED", 403);
        const k = camper(v.childId!); db.threads.unshift({ id: newId("t"), family: personById(k.parent)?.name ?? k.parent, about: k.first, to: v.to, messages: [row] }); wrote(p, v.to, personById(k.parent)?.name ?? k.parent); return ok;
      }
      if (!p.family) no("Only a family can start a conversation here.", "NOT_ALLOWED", 403);
      db.threads.unshift({ id: newId("t"), family: p.name, about: mine(id, v.childId!).first, to: v.to, messages: [row] }); wrote(p, v.to, p.name); return ok;
    },

    today: (id) => {
      const p = staff(id); const all = here(); const n = (s: string) => all.filter((k) => status(k) === s).length;
      const hour = new Date().getHours() + new Date().getMinutes() / 60; const now = PLAN.reduce((at, x, i) => (x[2] <= hour ? i : at), -1);
      const todos: { id: string; title: string; detail: string; action: string; icon: string; link: string }[] = [];
      const add = (title: string, detail: string, action: string, icon: string, link: string) => todos.push({ id: `c${todos.length}`, title, detail, action, icon, link });
      if (DESK.includes(p.camp) && n("coming")) add(`${n("coming")} campers still to arrive`, "Check-in is open", "Start checking in", "check", "/arrive");
      if (NURSE.includes(p.camp)) { const things = db.changes.filter((x) => !x.read).length + all.filter((k) => status(k) !== "home" && toCount(k).length).length + all.filter((k) => status(k) === "here").flatMap((k) => k.meds).filter((m) => m.brought && m.status === "due" && m.time !== AS_NEEDED).length;
        // This list is kept on the device, so it says only that there is something to do.
        if (things) add(`${things} ${things === 1 ? "thing" : "things"} to do for campers today`, "Open to see them", "Open the list", "check", "/care"); }
      const reports = p.camp === "director" ? db.incidents.filter((x) => !x.read).length : 0; if (reports) add(`${reports} new ${reports === 1 ? "report" : "reports"} to read`, "From camp staff", "Read", "doc", "/campers/incident");
      const mail = db.threads.filter((t) => t.messages.at(-1)!.family && (p.camp === "director" || t.to === p.camp)).length; if (mail) add(`${mail} ${mail === 1 ? "family is" : "families are"} waiting for a reply`, "Messages", "Answer", "mail", "/camp/messages");
      return { week: "Junior 1 Camp", day: "Arrival day", counts: { coming: n("coming"), here: n("here"), home: n("home") }, plan: PLAN.map(([time, title], i) => ({ id: `d${i}`, time, title, now: i === now })), todos };
    },
    campers: (id) => { const p = staff(id); const sees = p.camp !== "store" && p.camp !== "office"; return { campers: here().map((k) => ({
      id: k.id, name: short(k), age: age(k), cabin: k.cabin, status: status(k), arrived: k.arrived, leftWith: k.leftWith, missing: DESK.includes(p.camp) ? missing(k) : [], medicines: DESK.includes(p.camp) ? { toCount: toCount(k).length, toReturn: held(k).length } : null, pickup: DESK.includes(p.camp) ? k.pickup : null,
      care: sees ? { allergies: k.form.allergies, food: k.form.food, limits: p.camp === "kitchen" ? null : k.form.limits } : null,
    })) }; },
    arrival: (id, v) => { staff(id, ...NURSE); const k = camper(v.camperId); return { medicines: k.meds, countsSaved: k.counts, times: TIMES }; },
    countMedicines: (id, v) => { staff(id, ...NURSE); const k = camper(v.camperId);
      if (status(k) === "home") no(`${k.first} has gone home.`);
      if (v.seen !== k.counts) no("Someone saved a count since you looked. Check it, then count again if you need to.", "CONFLICT", 409);
      if (toCount(k).some((m) => v.counts[m.id] === undefined)) no("Count each medicine. Enter 0 if it was not brought.");
      for (const m of k.meds) if (v.counts[m.id] !== undefined) { m.brought = v.counts[m.id]!; m.counted = true; }
      k.counts++; if (status(k) === "coming" && !missing(k).some((m) => m.key === "form")) alert(id!, ["office"], "A camper is ready for check-in.", deskLink(k), `ready:${k.id}`); return ok;
    },
    addMedicine: (id, v) => { staff(id, ...NURSE); const k = camper(v.camperId); if (status(k) === "home") no(`${k.first} has gone home.`); if (!TIMES.includes(v.time)) no("Choose a time from the list."); if (status(k) === "coming") k.signed = null; k.meds.push({ id: newId("m"), name: v.name, dose: v.dose, time: v.time, reason: "", how: "", started: "", brought: v.brought, counted: true, returned: false, status: "due", when: "", times: [] }); return ok; },
    returnMedicines: (id, v) => { staff(id, ...NURSE); const k = camper(v.camperId); if (status(k) !== "here") no(`${k.first} is not at camp.`); for (const m of held(k)) if (v.medicineIds.includes(m.id)) m.returned = true; if (!held(k).length) alert(id!, ["office"], "A camper is ready to go home.", deskLink(k), `leaving:${k.id}`); return ok; },
    checkIn: (id, v) => {
      staff(id, ...DESK); const k = camper(v.camperId);
      if (k.arrived) no(`${k.first} is already checked in.`);
      const need = missing(k).map((m) => m.key), { signature: signed, activity, photo } = v.filledIn;
      if (need.includes("form")) no("The family finishes the health form on the camp website first.");
      if ((need.includes("signature") && !signed) || (need.includes("activity") && !activity) || (need.includes("photo") && !photo)) no("Finish the missing answers with the family first.");
      if (toCount(k).length) no("The nurse or camp director counts the medicines first.");
      if (v.screening.includes(true) && !v.note.trim()) no("Write down what you saw.");
      if (v.screening.includes(true)) db.changes.unshift({ id: newId("c"), camper: short(k), text: `At arrival: ${v.note}`, when: clock(), read: false });
      // A late check-in may carry wording that has changed since. Camp keeps which one the parent read.
      if (v.careVersion < 1 || v.careVersion > CARE.version) no("That care statement was not found.");
      if (need.includes("photo") && photo) { if (photo.version !== PHOTO.version) no("The photo wording has changed. Read it again.", "CONFLICT", 409); k.photos = photo.choice; }
      if (need.includes("activity") && activity) join(k, activity);
      k.signed ??= "Today"; k.careVersion = v.careVersion; k.arrived = clock(new Date(v.doneAt)); tell(k, `${k.first} is checked in at camp.`);
      takeBack(db.notices, `ready:${k.id}`); alertFamily(k, "Your camper is checked in at camp.", "arrival"); alert(id!, ["counselor"], "Campers have arrived.", "/campers");
      if (v.screening.includes(true)) alertCare(id!, `arrival:${k.id}`);
      return ok;
    },
    checkOut: (id, v) => {
      staff(id, ...DESK); const k = camper(v.camperId);
      if (!k.arrived || k.left) no(`${k.first} is not at camp.`);
      if (!k.pickup.includes(v.who)) no("This person is not on the pickup list. Do not release the camper.");
      if (toCount(k).length) no("The nurse or camp director counts the medicines first.");
      if (held(k).length) no("The nurse or camp director returns the medicines first.");
      k.left = clock(new Date(v.doneAt)); k.leftWith = v.who; tell(k, `${k.first} went home with ${v.who}.`);
      takeBack(db.notices, `leaving:${k.id}`); alertFamily(k, "Your camper went home with someone on your pickup list.", "leaving-camp"); alert(id!, ["counselor"], "Campers have gone home.", "/campers");
      return ok;
    },
    undoArrival: (id, v) => {
      staff(id, ...DESK); const k = camper(v.camperId);
      if (v.step === "checkOut" ? !k.left : !k.arrived || !!k.left) no("That was already changed. Look again.", "CONFLICT", 409);
      if (k.left) { k.left = null; k.leftWith = null; for (const m of k.meds) if (m.brought) m.returned = false; tell(k, `Correction: ${k.first} is still at camp.`); corrected(k, "leaving-camp", "Correction: your camper is still at camp."); }
      else if (k.arrived) { if (k.meds.some((m) => m.status !== "due" || m.times.length)) no("Medicines were recorded since arrival, so check-in stays."); k.arrived = null; tell(k, `Correction: ${k.first} is not checked in yet.`); corrected(k, "arrival", "Correction: your camper is not checked in yet."); }
      return ok;
    },
    round: (id) => { staff(id, ...NURSE); return { day: day(0), doses: here().filter((k) => status(k) === "here").flatMap((k) => k.meds.filter((m) => m.brought > 0).map((m) => ({ id: m.id, camperId: k.id, camper: short(k), cabin: k.cabin, medicine: m.name, dose: m.dose, time: m.time, asNeeded: m.time === AS_NEEDED, givenToday: m.times.length, allergies: k.form.allergies, status: m.status, when: m.when }))).sort((a, b) => Number(a.asNeeded) - Number(b.asNeeded) || (a.asNeeded ? 0 : timeValue(a.time) - timeValue(b.time))) }; },
    recordDose: (id, v) => {
      staff(id, ...NURSE); const k = here().find((x) => x.meds.some((m) => m.id === v.doseId)) ?? no("That medicine was not found.", "NOT_FOUND", 404); const m = k.meds.find((x) => x.id === v.doseId)!;
      if (status(k) !== "here") no("That camper is not at camp.");
      if (v.status === "given" && (!m.counted || !m.brought)) no("Count this medicine first.");
      if (v.day !== day(0)) no("This was for another day, so it was not recorded. Write it on the paper record.");
      const when = clock(new Date(v.doneAt));
      if (m.time === AS_NEEDED) {
        if (v.status === "refused" || v.status === "missed") no("An as-needed medicine is only given.");
        if (v.seen !== m.times.length) no("One was already recorded since you looked. Check before you give another.", "CONFLICT", 409);
        // Undo goes back to the dose before, with its own time.
        m.times = v.status === "given" ? [...m.times, when] : m.times.slice(0, -1); m.when = m.times.at(-1) ?? ""; return ok;
      }
      if (v.status !== "due" && m.status !== "due") no(`Already recorded as ${m.status} today.`, "ALREADY_RECORDED", 409);
      if (v.status === "due") takeBack(db.notices, `dose:${m.id}`); else if (v.status !== "given") alertCare(id!, `dose:${m.id}`);
      m.status = v.status; m.times = v.status === "given" ? [when] : []; m.when = v.status === "due" ? "" : when; return ok;
    },
    care: (id) => { staff(id, ...NURSE); const at = here().filter((k) => status(k) === "here"); return {
      uncounted: here().filter((k) => status(k) !== "home" && toCount(k).length).map((k) => ({ camperId: k.id, camper: short(k), cabin: k.cabin })),
      notBrought: at.flatMap((k) => k.meds.filter((m) => m.counted && !m.brought).map((m) => ({ camperId: k.id, camper: short(k), medicine: m.name }))),
      changes: db.changes.filter((c) => !c.read).map(({ read: _r, ...c }) => c), visits: db.visits, careGiven: CARE_GIVEN }; },
    form: (id, v) => { const p = staff(id, ...NURSE); const k = camper(v.camperId); db.opened.push({ camper: k.id, by: p.name, at: new Date().toISOString() }); return { camper: short(k), form: { ...k.form, medicines: k.meds, sections: sections(k) }, signed: k.signed, corrections: k.fixes }; },
    correctForm: (id, v) => { const p = staff(id, ...NURSE); const k = camper(v.camperId); k.fixes.unshift({ id: newId("f"), by: p.name, when: clock() }); k.form = { allergies: v.allergies, food: v.food, limits: v.limits }; k.check = true; alertFamily(k, "Camp updated a form. Please check it.", "form"); alertCare(p.id, `form:${k.id}`); return ok; },
    addVisit: (id, v) => { const p = staff(id, ...NURSE); const k = camper(v.camperId); if (status(k) === "home") no(`${k.first} has gone home, so this was not added. Write it on the paper record.`); if (!CARE_GIVEN.includes(v.care)) no("Choose the care given from the list."); db.visits.unshift({ id: newId("v"), camper: short(k), text: v.text, care: v.care, when: clock(new Date(v.doneAt)), by: p.name, familyTold: v.familyTold }); alertCare(p.id, `visit:${k.id}`); return ok; },
    readChange: (id, v) => { staff(id, ...NURSE); for (const c of db.changes) if (c.id === v.changeId) c.read = true; return ok; },
    incident: (id, v) => { const p = staff(id); db.incidents.push({ id: newId("i"), kind: v.kind, camper: v.camperId ? camper(v.camperId).id : "", what: v.what, done: v.done, by: p.name, at: v.doneAt }); alert(p.id, ["director"], "A new incident report is ready to read.", "/campers/incident", newId("incident")); return ok; },
    incidents: (id) => { const p = staff(id); return { reports: db.incidents.filter((x) => p.camp === "director" || x.by === p.name).map((x) => ({ id: x.id, kind: x.kind as (typeof incidentKinds)[number], about: x.camper ? short(camper(x.camper)) : "", what: x.what, done: x.done, by: x.by, when: `${shortDay(x.at)}, ${clock(new Date(x.at))}`, read: !!x.read })).reverse() }; },
    readIncident: (id, v) => { staff(id, "director"); for (const x of db.incidents) if (x.id === v.reportId) x.read = true;
      // Once every report is read, the director's alerts about them are done too.
      if (db.incidents.every((x) => x.read)) for (const n of db.notices) if (n.to === id && n.link === "/campers/incident") n.read = true;
      return ok; },
    behaviorNote: (id, v) => { const p = staff(id, "director", "nurse", "counselor"); db.notes.push({ id: newId("b"), camper: camper(v.camperId).id, text: v.text, by: p.name, at: v.doneAt }); alert(p.id, NURSE, "A new note about a camper is in the camp system.", "/"); return ok; },
  };
}
export const practiceCamp = () => new PracticeSystem(campContract, seedCamp, handlers);
