import { campContract, type CampContract, type CampRole, type HealthField } from "@/contract/camp";
import type { Handlers } from "@/contract/core";
import { personById } from "./accounts";
import { clock, newId, no, PracticeSystem, type Done } from "./system";

type Med = { id: string; name: string; dose: string; time: string; brought: number; counted: boolean; returned: boolean; status: "due" | "given" | "refused" | "missed"; when: string; times: number };
type Kid = {
  id: string; parent: string; first: string; last: string; born: string; weekId: string | null; wait: boolean; cabin: string; arrived: string | null; leftWith: string | null; left: string | null;
  acts: string[]; packed: string[]; pickup: string[]; photos: "yes" | "no" | "unanswered"; store: number; limit: number; purchases: { id: string; item: string; cents: number; when: string }[]; updates: { id: string; text: string; when: string }[];
  owed: number; form: Record<HealthField, string>; fixes: { id: string; field: string; was: string; why: string; by: string; when: string }[]; meds: Med[]; signed: string | null; missing: string[];
};
const D = 86_400_000;
const day = (offset: number) => { const d = new Date(Date.now() + offset * D); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** Whole years old on a day. Both are YYYY-MM-DD. */
const ageOn = (born: string, on: string) => Number(on.slice(0, 4)) - Number(born.slice(0, 4)) - (on.slice(5) < born.slice(5) ? 1 : 0);
/** A made-up birthday, a hundred days ago, that gives this age. */
const bornFor = (age: number) => { const d = day(-100); return `${Number(d.slice(0, 4)) - age}-${d.slice(5) === "02-29" ? "02-28" : d.slice(5)}`; };
const AS_NEEDED = "As needed";

export function seedCamp() {
  const week = (id: string, name: string, ages: string, minAge: number, maxAge: number, start: number, length: number, seats: number, text: string) => ({ id, name, ages, minAge, maxAge, startsOn: day(start), endsOn: day(start + length), seats, open: start > 0, text });
  // Practice always lands on the first day of Junior 1, so check-in can be tried any time.
  const weeks = [
    week("jr1", "Junior 1 Camp", "10 to 12", 10, 12, 0, 6, 60, "The first junior week of the summer."),
    week("jr2", "Junior 2 Camp", "10 to 12", 10, 12, 7, 6, 0, "A second week for the same ages."),
    week("cub", "Cub Camp", "7 to 9", 7, 9, 14, 6, 48, "For the youngest campers, many of them away from home for the first time."),
    week("teen", "Teen Camp", "13 to 17", 13, 17, 35, 6, 60, "The main teen week."),
    week("family", "Family Camp", "All ages", 4, 99, 21, 7, 30, "Parents and children come together."),
  ];
  const activities = [["ski", "Skiing and wakeboarding", "Ages 10 and up", 10, 6], ["climb", "Climbing wall", "Ages 10 and up", 10, 5], ["archery", "Archery", "Ages 9 and up", 9, 6], ["raft", "Rafting", "Ages 12 and up", 12, 3], ["craft", "Nature crafts", "All ages", 0, 10]].map(([id, name, rule, minAge, seats]) => ({ id: id as string, name: name as string, rule: rule as string, minAge: minAge as number, seats: seats as number }));
  const med = (id: string, name: string, dose: string, time: string, brought = 0): Med => ({ id, name, dose, time, brought, counted: brought > 0, returned: false, status: "due", when: "", times: 0 });
  const kid = (id: string, first: string, last: string, age: number, cabin: string, more: Partial<Kid> & { care?: Partial<Kid["form"]> } = {}): Kid => {
    const { care, ...rest } = more; const parent = `Sample parent of ${first}`;
    return { id, parent, first, last, born: bornFor(age), cabin, weekId: "jr1", wait: false, arrived: null, leftWith: null, left: null, acts: ["craft"], packed: [], pickup: [parent], photos: "yes", store: 1000, limit: 0, purchases: [], updates: [], owed: 0, meds: [], signed: "Last week", missing: [], fixes: [],
      form: { allergies: "", food: "", limits: "", doNotGive: "", tetanus: "June 2024 (sample)", insurance: "Sample Health Plan, SAMPLE-0001", notes: "", ...care }, ...rest };
  };
  return {
    done: [] as Done,
    weeks, activities,
    kids: [
      kid("riley", "Riley", "Reed", 11, "Cabin 3", { parent: "morgan", pickup: ["Morgan Reed", "Alex Reed"], acts: ["ski"], store: 2000, meds: [med("m1", "Allergy tablet", "1 tablet", "8:00 AM")], care: { allergies: "Peanuts", food: "No peanuts", doNotGive: "Ibuprofen", notes: "Carries an inhaler" }, signed: null, missing: ["Parent signature on the health form"], purchases: [] }),
      kid("jordan", "Jordan", "Reed", 7, "", { parent: "morgan", pickup: ["Morgan Reed"], weekId: null, acts: [], store: 0, photos: "unanswered", signed: null }),
      kid("harper", "Harper", "Vale", 11, "Cabin 3", { photos: "no", owed: 25000, meds: [med("m2", "Vitamin D", "1 chewable", "8:00 AM"), med("m3", "Inhaler", "2 puffs", "12:00 PM")] }),
      kid("quinn", "Quinn", "Tate", 12, "Cabin 3", { care: { allergies: "Bee stings", notes: "Epinephrine pen goes in the nurse bag" }, missing: ["Health care permission", "Insurance card number"] }),
      kid("nova", "Nova", "Pell", 10, "Cabin 4", { arrived: "1:42 PM", meds: [med("m4", "Antibiotic", "5 mL", "6:00 PM", 1)] }),
      kid("avery", "Avery", "Kent", 12, "Cabin 4", { arrived: "1:50 PM", meds: [med("m5", "Pain reliever", "1 tablet", AS_NEEDED, 10)] }),
      kid("rowan", "Rowan", "Bell", 12, "Cabin 4", { care: { allergies: "Dairy", food: "Dairy free" }, missing: ["Date of last tetanus shot"] }),
      kid("emerson", "Emerson", "Lane", 11, "Cabin 5", {}),
      kid("sky", "Sky", "Moss", 12, "Cabin 5", { care: { limits: "No deep water swimming" }, missing: ["Emergency contact"] }),
    ],
    threads: [
      { id: "t1", family: "Sample parent of Harper", about: "Harper", to: "office" as "office" | "nurse", read: false, messages: [{ id: "x1", by: "Sample parent of Harper", family: true, body: "Can Harper call home on Wednesday?", when: "This morning" }] },
      { id: "t2", family: "Sample parent of Quinn", about: "Quinn", to: "office" as "office" | "nurse", read: false, messages: [{ id: "x2", by: "Sample parent of Quinn", family: true, body: "We forgot the sleeping bag. Can we drop it off?", when: "This morning" }] },
    ],
    changes: [{ id: "c1", camper: "Riley R.", text: "New inhaler dose since sign-up.", when: "Yesterday", read: false }],
    visits: [{ id: "v1", camper: "Nova P.", text: "Scraped knee on the trail. Cleaned and covered.", care: "Bandage", when: "2:30 PM", by: "Noel Example", familyTold: true }],
    incidents: [] as { id: string; kind: string; camper: string; what: string; done: string; by: string; at: string }[],
    notes: [] as { id: string; camper: string; text: string; by: string; at: string }[],
    opened: [] as { camper: string; by: string; at: string }[],
    news: [{ id: "nw1", title: "Check-in starts at 2:00 PM", text: "Come to the lodge first. Forms finished at home use the fast lane.", when: "Today" }, { id: "nw2", title: "Write to your camper", text: "Drop letters at the office on arrival day and camp hands them out through the week.", when: "Yesterday" }],
    notices: [{ id: "cn1", to: "morgan", text: "Camp starts today. See what is left to do.", at: Date.now() - 3 * 3_600_000, read: false, link: "/camp" }],
    photos: [{ id: "ph1", title: "Evening on the lake", image: "sunset", kids: ["riley"] }, { id: "ph2", title: "Canoe dock", image: "dock", kids: ["riley", "avery"] }, { id: "ph3", title: "Trail walk", image: "nature", kids: ["harper", "riley"] }],
  };
}
export type CampDb = ReturnType<typeof seedCamp>;

const PLAN = [["7:30 AM", "Flag raising", 7.5], ["8:00 AM", "Breakfast and morning medicines", 8], ["9:30 AM", "Cabin activities", 9.5], ["12:00 PM", "Lunch", 12], ["2:00 PM", "Lake and activities", 14], ["5:30 PM", "Supper", 17.5], ["8:00 PM", "Campfire", 20]] as const;
const PACKING = ["Bible", "Water bottle", "Bedding", "Jacket", "Closed-toe shoes", "Swimsuit and towel", "Flashlight"];
const STORE_LIMITS = [0, 300, 500, 1000], ACTIVITY_LIMIT = 2;
const CARE_GIVEN = ["Rest", "Bandage", "Ice", "Medicine", "Called the family"];
const PHOTO = { version: 1, text: "May camp share pictures of your child with families in the same picture? Nothing is ever public. This is sample wording for practice." };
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
  const taken = (w: string) => db.kids.filter((k) => k.weekId === w && !k.wait).length;
  const weekView = (w: CampDb["weeks"][number]) => ({ ...w, seatsLeft: Math.max(0, w.seats - taken(w.id)) });
  const seats = (a: string, w: string | null) => db.activities.find((x) => x.id === a)!.seats - db.kids.filter((k) => k.weekId === w && k.acts.includes(a)).length;
  const status = (k: Kid) => (k.left ? "home" as const : k.arrived ? "here" as const : "coming" as const);
  const tell = (k: Kid, text: string) => k.updates.unshift({ id: newId("u"), text, when: clock() });

  const held = (k: Kid) => k.meds.filter((m) => m.brought > 0 && !m.returned);
  const toCount = (k: Kid) => k.meds.filter((m) => !m.counted);
  const age = (k: Kid) => ageOn(k.born, db.weeks.find((w) => w.id === k.weekId)?.startsOn ?? day(0));

  return {
    me: (id) => { const p = me(id); return { id: p.id, name: p.name, family: p.family, role: p.camp, healthOff: false }; },
    info: () => ({ about: "Camp Heritage is a lakeside camp for summer weeks, retreats and church events.", phone: "(515) 555-0199", address: "Camp Heritage, on the lake", weeks: db.weeks.map(weekView), activities: db.activities.map((a) => ({ ...a, seatsLeft: Math.max(0, seats(a.id, "jr1")) })), packing: PACKING, day: PLAN.map(([time, title]) => ({ time, title })), storeLimits: STORE_LIMITS, wording: { photo: PHOTO, health: HEALTH } }),
    news: (id) => { me(id); return { news: db.news }; },
    notices: (id) => ({ notices: db.notices.filter((n) => n.to === me(id).id).map((n) => ({ ...n, at: new Date(n.at).toISOString() })) }),
    readNotices: (id, { ids }) => { for (const n of db.notices) if (n.to === id && ids.includes(n.id)) n.read = true; return ok; },
    saveDevice: () => ok,
    children: (id) => ({ children: db.kids.filter((k) => k.parent === me(id).id).map((k) => {
      const w = db.weeks.find((x) => x.id === k.weekId) ?? null;
      return { id: k.id, first: k.first, name: `${k.first} ${k.last}`, age: age(k), picture: "", week: w, waitlisted: k.wait, cabin: k.cabin, stage: !w || k.wait ? "none" as const : k.left ? "after" as const : k.arrived ? "at" as const : "before" as const,
        steps: [
          { key: "signup" as const, title: "Sign up", detail: w ? w.name : "Pick a week", done: !!w },
          { key: "health" as const, title: "Finish the health form", detail: k.signed ? "Finished" : "On the camp website", done: !!k.signed },
          { key: "activities" as const, title: "Pick activities", detail: k.acts.length ? `${k.acts.length} picked` : "Choose below", done: k.acts.length > 0 },
          { key: "photo" as const, title: "Photo choice", detail: k.photos === "unanswered" ? "Yes or no" : k.photos === "yes" ? "Photos on" : "Photos off", done: k.photos !== "unanswered" },
        ],
        activityIds: k.acts, activityLimit: ACTIVITY_LIMIT, packed: k.packed, pickup: k.pickup, photos: k.photos, storeCents: k.store, dailyLimitCents: k.limit, purchases: k.purchases, updates: k.updates, owedCents: k.owed };
    }) }),
    signUp: (id, v) => {
      const p = me(id); if (!p.family) no("Set up a camp family account first.", "NOT_ALLOWED", 403);
      const w = db.weeks.find((x) => x.id === v.weekId) ?? no("That week was not found.", "NOT_FOUND", 404);
      let k = v.childId ? mine(id, v.childId) : null;
      if (k?.weekId) no(`${k.first} is already signed up. Call camp to change weeks.`);
      if (!k && (!v.first || !v.last)) no("Add your child’s first and last name.");
      if (!w.open) no("Sign-up for that week is closed.");
      const years = ageOn(v.birthDate, w.startsOn);
      if (years < w.minAge || years > w.maxAge) no(`${w.name} is for ages ${w.ages}.`);
      if (!k) { k = { ...structuredClone(db.kids.find((x) => x.id === "jordan")!), id: newId("k"), parent: p.id, first: v.first, last: v.last, acts: [], packed: [], pickup: [p.name], purchases: [], updates: [], meds: [], photos: "unanswered", signed: null, missing: [], weekId: null }; db.kids.push(k); }
      const full = taken(w.id) >= w.seats; Object.assign(k, { born: v.birthDate, weekId: w.id, wait: full, missing: full ? [] : ["Parent signature on the health form"] });
      return { childId: k.id, waitlisted: full };
    },
    chooseActivity: (id, v) => {
      const k = mine(id, v.childId); if (!v.on) { k.acts = k.acts.filter((a) => a !== v.activityId); return ok; }
      const a = db.activities.find((x) => x.id === v.activityId) ?? no("That activity was not found.");
      if (k.acts.includes(a.id)) return ok;
      if (age(k) < a.minAge) no(`${a.name} is for ${a.rule.toLowerCase()}.`);
      if (k.acts.length >= ACTIVITY_LIMIT) no(`Pick up to ${ACTIVITY_LIMIT}. Drop one first.`);
      if (seats(a.id, k.weekId) <= 0) no(`${a.name} is full.`);
      k.acts.push(a.id); return ok;
    },
    setPacked: (id, v) => { mine(id, v.childId).packed = v.packed; return ok; },
    setPickup: (id, v) => { mine(id, v.childId).pickup = v.people; return ok; },
    setPhotos: (id, v) => { if (v.version !== PHOTO.version) no("The photo wording has changed. Read it again.", "CONFLICT", 409); mine(id, v.childId).photos = v.choice; return ok; },
    setStoreLimit: (id, v) => { if (!STORE_LIMITS.includes(v.cents)) no("Choose a limit from the list."); mine(id, v.childId).limit = v.cents; return ok; },
    // A picture shows only when every child in it has a yes.
    photos: (id) => { const own = db.kids.filter((k) => k.parent === me(id).id); return { photos: db.photos.filter((p) => p.kids.some((k) => own.some((o) => o.id === k)) && p.kids.every((k) => db.kids.find((x) => x.id === k)?.photos === "yes")).map((p) => ({ id: p.id, title: p.title, image: p.image, children: own.filter((o) => p.kids.includes(o.id)).map((o) => o.first) })) }; },
    removePhoto: (id, { photoId }) => { me(id); const p = db.photos.find((x) => x.id === photoId && x.kids.some((k) => db.kids.find((y) => y.id === k)?.parent === id)) ?? no("That picture was not found.", "NOT_FOUND", 404); db.photos = db.photos.filter((x) => x !== p); return ok; },
    webLink: (id, { to }) => { me(id); if (!/^(health|pay|store):.|^home$/.test(to)) no("That page was not found.", "NOT_FOUND", 404); if (to.includes(":")) mine(id, to.split(":")[1]!); return { url: `https://example.org/practice-camp?to=${encodeURIComponent(to)}`, expiresAt: new Date(Date.now() + 60_000).toISOString() }; },
    threads: (id) => {
      const p = me(id); const role = p.camp; const list = role ? db.threads.filter((t) => role === "director" || t.to === role) : db.threads.filter((t) => t.family === p.name);
      return { threads: list.map((t) => ({ id: t.id, with: role ? t.family : t.to === "nurse" ? "Camp nurse" : "Camp office", to: t.to, about: t.about, unread: !!role && !t.read, messages: t.messages.map((m) => ({ id: m.id, mine: role ? !m.family : m.family, author: m.by, body: m.body, when: m.when })) })) };
    },
    message: (id, v) => {
      const p = me(id); const row = { id: newId("x"), by: p.name, family: !p.camp, body: v.body, when: clock() };
      if (v.threadId) { const t = db.threads.find((x) => x.id === v.threadId && (p.camp ? p.camp === "director" || x.to === p.camp : x.family === p.name)) ?? no("That conversation was not found.", "NOT_FOUND", 404); t.messages.push(row); t.read = !!p.camp; return ok; }
      if (!p.family) no("Only a family can start a conversation here.", "NOT_ALLOWED", 403);
      db.threads.unshift({ id: newId("t"), family: p.name, about: v.childId ? mine(id, v.childId).first : "Our family", to: v.to, read: false, messages: [row] }); return ok;
    },

    today: (id) => {
      const p = staff(id); const all = here(); const n = (s: string) => all.filter((k) => status(k) === s).length;
      const hour = new Date().getHours() + new Date().getMinutes() / 60; const now = PLAN.reduce((at, x, i) => (x[2] <= hour ? i : at), -1);
      const todos: { id: string; title: string; detail: string; action: string; icon: string; link: string }[] = [];
      const add = (title: string, detail: string, action: string, icon: string, link: string) => todos.push({ id: `c${todos.length}`, title, detail, action, icon, link });
      if (DESK.includes(p.camp) && n("coming")) add(`${n("coming")} campers still to arrive`, "Check-in is open", "Start checking in", "check", "/arrive");
      if (NURSE.includes(p.camp)) { const c = db.changes.filter((x) => !x.read).length; if (c) add("A parent changed health information", `${c} to read`, "Read the change", "bell", "/care"); const wait = all.filter((k) => status(k) !== "home" && toCount(k).length).length; if (wait) add(`${wait} ${wait === 1 ? "camper has" : "campers have"} medicines to count`, "Check-in waits until they are counted", "Count them", "med", "/care"); const due = all.filter((k) => status(k) === "here").flatMap((k) => k.meds).filter((m) => m.brought && m.status === "due" && m.time !== AS_NEEDED).length; if (due) add(`${due} ${due === 1 ? "medicine" : "medicines"} to give today`, "By time of day", "Open the medicine list", "med", "/care"); }
      const mail = db.threads.filter((t) => !t.read && (p.camp === "director" || t.to === p.camp)).length; if (mail) add(`${mail} ${mail === 1 ? "family is" : "families are"} waiting for a reply`, "Messages", "Answer", "mail", "/camp/messages");
      return { week: "Junior 1 Camp", day: "Arrival day", counts: { coming: n("coming"), here: n("here"), home: n("home") }, plan: PLAN.map(([time, title], i) => ({ id: `d${i}`, time, title, now: i === now })), todos };
    },
    campers: (id) => { const p = staff(id); const sees = p.camp !== "store" && p.camp !== "office"; return { campers: here().map((k) => ({
      id: k.id, name: short(k), age: age(k), cabin: k.cabin, status: status(k), arrived: k.arrived, leftWith: k.leftWith, missing: DESK.includes(p.camp) ? k.missing : [], medicines: DESK.includes(p.camp) ? { toCount: toCount(k).length, toReturn: held(k).length } : null, pickup: DESK.includes(p.camp) ? k.pickup : null,
      care: sees ? { allergies: k.form.allergies, food: k.form.food, limits: p.camp === "kitchen" ? null : k.form.limits } : null,
    })) }; },
    arrival: (id, v) => { staff(id, ...NURSE); return { medicines: camper(v.camperId).meds.map(({ status: _s, when: _w, times: _t, ...m }) => m) }; },
    countMedicines: (id, v) => { staff(id, ...NURSE); const k = camper(v.camperId);
      if (status(k) === "home") no(`${k.first} has gone home.`);
      if (toCount(k).some((m) => v.counts[m.id] === undefined)) no("Count each medicine. Enter 0 if it was not brought.");
      for (const m of k.meds) if (v.counts[m.id] !== undefined) { m.brought = v.counts[m.id]!; m.counted = true; }
      return ok;
    },
    addMedicine: (id, v) => { staff(id, ...NURSE); const k = camper(v.camperId); if (status(k) === "home") no(`${k.first} has gone home.`); k.meds.push({ id: newId("m"), name: v.name, dose: v.dose, time: v.time, brought: v.brought, counted: true, returned: false, status: "due", when: "", times: 0 }); return ok; },
    returnMedicines: (id, v) => { staff(id, ...NURSE); const k = camper(v.camperId); if (status(k) !== "here") no(`${k.first} is not at camp.`); for (const m of held(k)) if (v.medicineIds.includes(m.id)) m.returned = true; return ok; },
    checkIn: (id, v) => {
      staff(id, ...DESK); const k = camper(v.camperId);
      if (k.arrived) no(`${k.first} is already checked in.`);
      if (k.missing.some((m) => !v.filledIn[m]?.trim())) no("Finish the missing answers with the family first.");
      if (toCount(k).length) no("The nurse or camp director counts the medicines first.");
      if (v.screening.includes(true) && !v.note.trim()) no("Write down what you saw.");
      if (v.screening.includes(true)) db.changes.unshift({ id: newId("c"), camper: short(k), text: `At arrival: ${v.note}`, when: clock(), read: false });
      k.missing = []; k.signed ??= "Today"; k.arrived = clock(new Date(v.doneAt)); tell(k, `${k.first} is checked in at camp.`); return ok;
    },
    checkOut: (id, v) => {
      staff(id, ...DESK); const k = camper(v.camperId);
      if (!k.arrived || k.left) no(`${k.first} is not at camp.`);
      if (!k.pickup.includes(v.who)) no("This person is not on the pickup list. Do not release the camper.");
      if (toCount(k).length) no("The nurse or camp director counts the medicines first.");
      if (held(k).length) no("The nurse or camp director returns the medicines first.");
      k.left = clock(new Date(v.doneAt)); k.leftWith = v.who; tell(k, `${k.first} went home with ${v.who}.`); return ok;
    },
    undoArrival: (id, v) => {
      staff(id, ...DESK); const k = camper(v.camperId);
      if (k.left) { k.left = null; k.leftWith = null; for (const m of k.meds) if (m.brought) m.returned = false; tell(k, `Correction: ${k.first} is still at camp.`); }
      else if (k.arrived) { if (k.meds.some((m) => m.status !== "due" || m.times)) no("Medicines were recorded since arrival, so check-in stays."); k.arrived = null; tell(k, `Correction: ${k.first} is not checked in yet.`); }
      return ok;
    },
    round: (id) => { staff(id, ...NURSE); return { day: day(0), doses: here().filter((k) => status(k) === "here").flatMap((k) => k.meds.filter((m) => m.brought > 0).map((m) => ({ id: m.id, camperId: k.id, camper: short(k), cabin: k.cabin, medicine: m.name, dose: m.dose, time: m.time, asNeeded: m.time === AS_NEEDED, givenToday: m.times, allergies: k.form.allergies, status: m.status, when: m.when }))).sort((a, b) => Number(a.asNeeded) - Number(b.asNeeded) || (a.asNeeded ? 0 : timeValue(a.time) - timeValue(b.time))) }; },
    recordDose: (id, v) => {
      staff(id, ...NURSE); const k = here().find((x) => x.meds.some((m) => m.id === v.doseId)) ?? no("That medicine was not found.", "NOT_FOUND", 404); const m = k.meds.find((x) => x.id === v.doseId)!;
      if (status(k) !== "here") no("That camper is not at camp.");
      if (!m.counted || !m.brought) no("Count this medicine first.");
      if (v.day !== day(0)) no("This was for another day, so it was not recorded. Write it on the paper record.");
      const when = clock(new Date(v.doneAt));
      if (m.time === AS_NEEDED) {
        if (v.status === "refused" || v.status === "missed") no("An as-needed medicine is only given.");
        if (v.seen !== m.times) no("Someone else recorded this since you looked. Check before you give it.", "CONFLICT", 409);
        m.times = Math.max(0, m.times + (v.status === "given" ? 1 : -1)); m.when = m.times ? when : ""; return ok;
      }
      if (v.status !== "due" && m.status !== "due") no(`Already recorded as ${m.status} today.`, "ALREADY_RECORDED", 409);
      m.status = v.status; m.times = v.status === "given" ? 1 : 0; m.when = v.status === "due" ? "" : when; return ok;
    },
    care: (id) => { staff(id, ...NURSE); const at = here().filter((k) => status(k) === "here"); return {
      uncounted: here().filter((k) => status(k) !== "home" && toCount(k).length).map((k) => ({ camperId: k.id, camper: short(k), cabin: k.cabin })),
      notBrought: at.flatMap((k) => k.meds.filter((m) => m.counted && !m.brought).map((m) => ({ camperId: k.id, camper: short(k), medicine: m.name }))),
      changes: db.changes.filter((c) => !c.read).map(({ read: _r, ...c }) => c), visits: db.visits, careGiven: CARE_GIVEN }; },
    form: (id, v) => { const p = staff(id, ...NURSE); const k = camper(v.camperId); db.opened.push({ camper: k.id, by: p.name, at: new Date().toISOString() }); return { camper: short(k), form: { ...k.form, medicines: k.meds.map(({ id: mid, name, dose, time }) => ({ id: mid, name, dose, time })) }, signed: k.signed, corrections: k.fixes.map(({ was: _was, ...f }) => f) }; },
    correctForm: (id, v) => { const p = staff(id, ...NURSE); const k = camper(v.camperId); k.fixes.unshift({ id: newId("f"), field: v.field, was: k.form[v.field], why: v.why, by: p.name, when: clock() }); k.form[v.field] = v.value; return ok; },
    addVisit: (id, v) => { const p = staff(id, ...NURSE); const k = camper(v.camperId); if (!CARE_GIVEN.includes(v.care)) no("Choose the care given from the list."); db.visits.unshift({ id: newId("v"), camper: short(k), text: v.text, care: v.care, when: clock(new Date(v.doneAt)), by: p.name, familyTold: v.tellFamily }); if (v.tellFamily) tell(k, "Camp will call you today."); return ok; },
    readChange: (id, v) => { staff(id, ...NURSE); for (const c of db.changes) if (c.id === v.changeId) c.read = true; return ok; },
    incident: (id, v) => { const p = staff(id); db.incidents.push({ id: newId("i"), kind: v.kind, camper: v.camperId ? camper(v.camperId).id : "", what: v.what, done: v.done, by: p.name, at: v.doneAt }); return ok; },
    behaviorNote: (id, v) => { const p = staff(id); db.notes.push({ id: newId("b"), camper: camper(v.camperId).id, text: v.text, by: p.name, at: v.doneAt }); return ok; },
  };
}
export const practiceCamp = () => new PracticeSystem(campContract, seedCamp, handlers);
