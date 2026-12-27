/**
 * Uses the app the way people do, in a real browser, at sizes from a small phone to a large tablet.
 *   npm run build:web && npm run walk          (needs Playwright with Chromium)
 * SHOTS=folder saves pictures. It checks the web copy: iPhone and Android need their own look.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { serve } from "../tools/serve-web.mjs";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? "playwright");
const sizes = { small: [320, 640], phone: [390, 844], sideways: [844, 390], fold: [673, 841], tablet: [820, 1180], tabletWide: [1180, 820], big: [1366, 1024], splitScreen: [507, 1024] };
const server = await serve(0);
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const problems = [];
let looks = 0;

async function person(size, more = {}) {
  const [width, height] = sizes[size];
  const context = await browser.newContext({ viewport: { width, height }, ...more });
  const p = await context.newPage();
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => problems.push(`${size}: ${e.message}`));
  // Screens behind the current one stay in the page, marked inert.
  const seen = (locator) => locator.and(p.locator(":not([inert] *)")).filter({ visible: true });
  const t = {
    p, size, seen,
    tap: (name, n = 0) => seen(p.getByRole("button", { name, exact: true })).nth(n).click(),
    pick: (name) => seen(p.getByRole("radio", typeof name === "string" ? { name, exact: true } : { name })).first().click(),
    tick: (name) => seen(p.getByRole("checkbox", { name })).first().click(),
    fill: (name, text) => seen(p.getByLabel(name, { exact: true })).first().fill(text),
    sees: async (text) => seen(p.getByText(text)).first().waitFor(),
    async menu(name) { await seen(p.getByRole("tab", { name: new RegExp(`^${name}`) })).first().click(); await p.waitForTimeout(250); },
    async signIn(name) {
      if (await seen(p.getByRole("button", { name: /Open my page$/ })).count()) { await t.tap(/Open my page$/); await t.tap("Sign out"); await seen(p.getByRole("button", { name: "Sign out" })).last().click(); await t.sees("Iowa-Missouri Conference"); }
      await t.tap("Sign in"); await t.tap(new RegExp(`^${name}`)); await seen(p.getByRole("button", { name: /Open my page$/ })).first().waitFor(); await p.waitForTimeout(300);
    },
    confirm: () => t.tap("Confirm it’s me"),
/** Nothing runs off the side, and nothing is too small to tap. */
    async look(name) {
      looks++;
      await p.waitForTimeout(250);
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${size}-${name}.png` });
      const found = await p.evaluate(() => {
        const bad = [], w = innerWidth;
        const shown = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !e.closest("[aria-hidden=true],[inert]");
        const slides = (e) => { for (let x = e.parentElement; x; x = x.parentElement) if (/auto|scroll/.test(getComputedStyle(x).overflowX) && x.scrollWidth > x.clientWidth + 2 && x.clientWidth < w) return true; return false; };
        for (const e of document.querySelectorAll('[role=button],[role=tab],[role=radio],[role=checkbox],input,textarea')) { const r = e.getBoundingClientRect(); if (!shown(e) || !r.width || slides(e)) continue; if (r.height < 43.5 || r.width < 43.5) bad.push(`small: ${e.getAttribute("aria-label") ?? e.textContent.slice(0, 30)} ${Math.round(r.width)}x${Math.round(r.height)}`); if (r.right > w + 1 || r.left < -1) bad.push(`off the side: ${e.getAttribute("aria-label") ?? e.textContent.slice(0, 30)}`); }
        for (const e of document.querySelectorAll("div[dir=auto],span,h1,h2,h3")) { const r = e.getBoundingClientRect(); if (shown(e) && r.width && !slides(e) && (r.right > w + 1.5 || r.left < -1.5)) bad.push(`words off the side: ${e.textContent.slice(0, 40)}`); }
        return [...new Set(bad)].slice(0, 5);
      });
      for (const f of found) problems.push(`${size} ${name}: ${f}`);
    },
    done: () => context.close(),
  };
  await p.goto(base);
  await t.sees("Iowa-Missouri Conference");
  return t;
}

/** Every main screen for every kind of person. */
async function tour(size, more) {
  const t = await person(size, more);
  await t.look("visitor");
  for (const [name, menus] of Object.entries({ Morgan: ["Events", "Community", "Camp", "Me"], Dana: ["My Club"], Jo: ["Community", "Classes"], Alex: ["Classes"], Taylor: ["Office"], Jamie: ["Clubs"], Skyler: ["Clubs"], Sam: ["Arrive", "Health"], Pat: ["Campers"] })) {
    await t.signIn(name); await t.look(`${name}-home`);
    for (const m of menus) {
      await t.menu(m);
      const ask = t.seen(t.p.getByRole("button", { name: "Confirm it’s me" }));
      if (await ask.count()) await ask.first().click();
      await t.p.waitForTimeout(250); await t.look(`${name}-${m}`);
    }
  }
  await t.done();
}

const jobs = {
  async leaderWithNoSignal() {
    const t = await person("phone"); await t.signIn("Dana");
    await t.menu("Events"); await t.tap(/^Honors Weekend/); await t.sees("Honor classes, worship"); await t.look("event"); await t.pick("Schedule"); await t.sees("Opening worship"); await t.tap("Back"); await t.sees("Register, plan your weekend");
    await t.tap("Passes"); await t.sees("Riverton Pathfinders"); await t.look("passes");
    await t.tap(/Alerts/); await t.sees("Mark all read"); await t.tap("Back");
    await t.p.evaluate(() => 0);
    await t.menu("Me"); await t.tap(/^Practice with no signal/); await t.tap("Try with no signal"); await t.tap("Back");
    await t.menu("Community"); await t.pick("Chats"); await t.tap(/^Directors lounge/);
    // Nothing of this group was on the device yet, so it says so plainly instead of showing an empty chat.
    await t.sees("Could not reach the server"); await t.look("no-signal");
    await t.tap(/no signal/i); await t.tap("Signal is back"); await t.tap("Back"); await t.tap("Try again"); await t.sees("Does anyone have a spare canopy");
    await t.tap("Back"); await t.menu("Me"); await t.tap(/^Practice with no signal/); await t.tap("Try with no signal"); await t.tap("Back"); await t.menu("Community"); await t.tap(/^Directors lounge/);
    await t.fill("Message", "We have two canopies."); await t.tap("Send"); await t.sees("Waiting to send"); await t.look("chat-waiting");
    await t.tap(/1 saved change is waiting/); await t.sees("Chat message"); await t.tap("Signal is back"); await t.sees("Everything has been sent."); await t.tap("Back");
    await t.sees("We have two canopies.");
    assert.equal(await t.seen(t.p.getByText("We have two canopies.", { exact: true })).count(), 1);
    await t.done();
  },
  async family() {
    const t = await person("phone"); await t.signIn("Morgan");
    await t.tap("Read and sign"); await t.sees("In the real app this opens the website"); await t.p.waitForTimeout(300);
    await t.menu("Events"); await t.tap(/^Honors Weekend/); await t.tap("Register"); await t.tap("Add a person"); await t.look("register");
    await t.seen(t.p.getByLabel("First name", { exact: true })).nth(1).fill("Riley"); await t.pick(/^Tent site/); await t.tap("Register"); await t.sees("Show this at the welcome table."); await t.sees("$50 to pay");
    await t.menu("Community"); await t.pick("Feed"); await t.tap("Share a post, question, ride or prayer"); await t.tap("I agree"); await t.fill("What would you like to say?", "We can bring apples."); await t.tap("Post"); await t.sees("We can bring apples.");
    await t.tap("Report"); await t.tick(/^Also hide everything/); await t.look("report"); await t.tap("Send report"); await t.p.waitForTimeout(500);
    await t.menu("Camp"); await t.tap("Open Riley’s summer"); await t.look("summer"); await t.tick(/^Bible/); await t.tap(/^Finish the health form/); await t.sees("In the real app this opens the website"); await t.tap("Back");
    await t.tap("Photos"); await t.sees("Canoe dock"); await t.tap("Take this picture down"); await t.tap("Yes, take it down for everyone"); await t.sees("The picture is down for every family."); await t.look("photos"); await t.tap("Back");
    const leaders = t.seen(t.p.getByRole("button", { name: /^Leadership Camp/ })); assert.match(await leaders.getAttribute("aria-label"), /Apply on the camp website\. Apply$/); assert.equal(await t.seen(t.p.getByText(/Ages all ages/i)).count(), 0);
    await t.tap("Sign up"); await t.fill("Birth date", "6/30/2015"); await t.pick("Another person"); assert.equal(await t.seen(t.p.getByLabel("Birth date", { exact: true })).inputValue(), "", "a birth date never moves to someone else"); await t.fill("First name", "Sample"); await t.fill("Last name", "Child"); await t.fill("Birth date", `1/2/${new Date().getFullYear() - 11}`); await t.pick("Female"); await t.look("camp-sign-up"); await t.pick(/^Junior 2/); await t.tap("Sign up"); await t.sees("That week is full, so they are on the waitlist.");
    await t.done();
  },
  async campDesk() {
    const t = await person("tabletWide"); await t.signIn("Kim"); await t.menu("Arrive"); await t.confirm();
    await t.tap(/^Harper V/); await t.sees(/Send the family to the nurse/); await t.look("wait-for-count");
    assert(await t.seen(t.p.getByRole("button", { name: "Check Harper in" })).isDisabled(), "check-in waits for the count");
    await t.signIn("Noel"); await t.menu("Health"); await t.confirm(); await t.sees("Medicines to count"); await t.look("nurse"); await t.tap("Count", 1);
    await t.sees("Vitamin D"); await t.tap("Not brought", 1); await t.seen(t.p.getByRole("button", { name: "Count", exact: true })).last().click(); await t.look("count"); await t.tap("Save count"); await t.sees("Counted.");
    // Going to another page closes an open count, so it can't be taken for someone else's.
    await t.tap("Count"); await t.sees("Count for Riley R."); await t.p.goBack(); await t.p.waitForTimeout(400); assert.equal(await t.seen(t.p.getByText("Count for Riley R.")).count(), 0, "the count closes with its page"); await t.menu("Health");
    await t.tap("Given"); await t.p.waitForTimeout(400); await t.tap("Record one given"); await t.sees(/^Given once today/);
    await t.tap("Record one given"); await t.sees(/Record one more\?$/); await t.look("one-more-dose"); await t.tap("No, go back"); await t.sees(/^Given once today/); await t.tap("Record one given"); await t.tap("Yes, one more was given"); await t.sees(/^Given 2 times today/); await t.pick("All today"); await t.sees(/^Given \d/); await t.look("medicine-round");
    // With no signal, a dose and an undo have their own names in the waiting list.
    await t.menu("Me"); await t.tap(/^Practice with no signal/); await t.tap("Try with no signal"); await t.tap("Back"); await t.menu("Health"); await t.tap("Undo last"); await t.sees(/An undo is waiting to send$/); await t.tap("Record one given"); await t.tap("Yes, one more was given"); await t.sees(/last one waiting to send$/);
    await t.menu("Me"); await t.tap(/^Practice with no signal/); await t.sees("Medicine undone"); await t.sees("Medicine given"); await t.look("medicines-waiting"); await t.tap("Signal is back"); await t.sees("Everything has been sent."); await t.tap("Back"); await t.menu("Health");
    await t.tap("Open a health form"); await t.fill("Name or cabin", "Sky"); await t.tap("Whole health form"); await t.sees("No deep water swimming"); await t.tap("Correct"); await t.fill("Food needs", "No dairy"); await t.look("correct-form"); await t.tap("Save correction"); await t.sees(/^Corrected by Noel Example/); await t.sees("Backup contact"); await t.look("whole-form");
    await t.menu("Arrive"); await t.pick("Going home"); await t.tap(/^Nova P/); await t.pick("Sample parent of Nova"); await t.tick(/photo ID$/); await t.tick(/^Antibiotic/); await t.look("going-home"); await t.tap("Save as returned"); await t.sees("Returned.");
    await t.signIn("Kim"); await t.menu("Arrive"); await t.confirm(); await t.tap(/^Harper V/); for (let i = 0; i < 4; i++) await t.seen(t.p.getByRole("radio", { name: "No", exact: true })).nth(i).click();
    await t.sees(/^I give camp permission to care for Harper V/); await t.fill("Parent’s full name", "Sample Parent"); await t.look("check-in"); await t.tap("Check Harper in"); await t.sees("Harper is checked in.");
    await t.tap(/^Quinn T/); await t.sees(/^The health form is not finished/); assert(await t.seen(t.p.getByRole("button", { name: "Check Quinn in" })).isDisabled(), "check-in waits for the health form"); await t.tap(/^Sky M/); await t.sees(/pictures of Sky M/); await t.look("missing-photo-choice");
    await t.pick("Going home"); await t.tap(/^Nova P/); await t.pick("Sample parent of Nova"); await t.tap("Send Nova home"); await t.sees("Check their photo ID first."); await t.tick(/photo ID$/); await t.fill("Person picking up", "Sample Parent"); await t.tap("Send Nova home"); await t.sees("Nova is signed out.");
    await t.menu("Me"); await t.menu("Today"); await t.tap("Camp mail"); await t.tap("Write to a family"); await t.pick("Harper V."); await t.fill("Message", "Harper can call home on Wednesday."); await t.look("write-to-family"); await t.tap("Send"); await t.sees("Harper can call home on Wednesday.");
    await t.done();
  },
  async addedMedicine() {
    const t = await person("tablet"); await t.signIn("Noel"); await t.menu("Arrive"); await t.confirm(); await t.tap(/^Emerson L/); await t.sees("None on the form.");
    const add = async (name) => { await t.tap("Add one not on the form"); await t.fill("Name of the medicine", name); await t.fill("Dose", "1 tablet"); await t.seen(t.p.getByRole("radiogroup", { name: "Time" })).getByRole("radio").first().click(); await t.tap("Add medicine"); await t.sees(name); };
    await add("Sample tablet"); assert.equal(await t.seen(t.p.getByText("None on the form.")).count(), 0); await t.look("added-medicine");
    // The waiting list never says whose medicine it is.
    await t.menu("Me"); await t.tap(/^Practice with no signal/); await t.tap("Try with no signal"); await t.tap("Back"); await t.menu("Arrive"); await add("Second tablet");
    await t.menu("Me"); await t.tap(/^Practice with no signal/); await t.sees("Added medicine"); assert.equal(await t.seen(t.p.getByText(/Emerson|Second tablet/)).count(), 0, "no name in the waiting list"); await t.tap("Signal is back"); await t.sees("Everything has been sent.");
    await t.done();
  },
  async countWaiting() {
    const t = await person("tablet"); await t.signIn("Noel"); await t.menu("Arrive"); await t.confirm(); await t.tap(/^Riley R/); await t.sees(/^Count what was brought/);
    await t.menu("Me"); await t.tap(/^Practice with no signal/); await t.tap("Try with no signal"); await t.tap("Back"); await t.menu("Arrive"); while (await t.seen(t.p.getByRole("button", { name: "Count", exact: true })).count()) await t.tap("Count");
    await t.tap("Save count"); await t.sees(/ · 1 brought$/); assert.equal(await t.seen(t.p.getByText(/Not brought/)).count(), 0, "a count that waits to send shows"); await t.look("count-waiting"); await t.done();
  },
  async campPagesByAddress() {
    const pages = ["/arrive", "/arrive/riley", "/care", "/care/sky", "/campers", "/campers/incident", "/campers/note", "/campers/message", "/camp/messages"];
    const opens = { Pat: ["/campers", "/campers/incident", "/campers/note"], Kim: ["/arrive", "/arrive/riley", "/campers", "/campers/incident", "/campers/message", "/camp/messages"], Noel: pages, Morgan: ["/camp/messages"], Taylor: [] };
    await Promise.all(Object.entries(opens).map(async ([name, open]) => {
      const t = await person("tablet"); await t.signIn(name);
      for (const page of pages) {
        await t.p.evaluate((to) => { history.pushState(null, "", to); dispatchEvent(new PopStateEvent("popstate")); }, page); await t.p.waitForTimeout(700);
        const ask = t.seen(t.p.getByRole("button", { name: "Confirm it’s me" })); if (await ask.count()) { await ask.click(); await t.p.waitForTimeout(500); }
        assert.equal(new URL(t.p.url()).pathname, page, `${name} is on ${page}`);
        const closed = await t.seen(t.p.getByText(/^This page isn’t part of your camp job/)).count() > 0; assert.equal(!closed, open.includes(page), `${name} at ${page}`);
      }
      await t.done();
    }));
  },
  async formKeptBehindSecondStep() {
    const t = await person("tabletWide"); await t.signIn("Kim"); await t.menu("Arrive"); await t.confirm();
    await t.tap(/^Emerson L/); await t.fill("Parent’s full name", "Sample Parent");
    // Three minutes in another app: the second step is forgotten.
    await t.p.evaluate(() => { const go = (s) => { Object.defineProperty(document, "visibilityState", { value: s, configurable: true }); Object.defineProperty(document, "hidden", { value: s === "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }; const now = Date.now; go("hidden"); Date.now = () => now() + 180_000; go("visible"); });
    await t.sees("Confirm it’s you"); await t.look("covered");
    const covered = await t.p.getByLabel("Parent’s full name", { exact: true }).evaluate((e) => !!e.closest('[aria-hidden="true"]')); assert(covered, "the form is covered");
    await t.confirm(); assert.equal(await t.seen(t.p.getByLabel("Parent’s full name", { exact: true })).first().inputValue(), "Sample Parent");
    await t.done();
  },
  async office() {
    const t = await person("tablet"); await t.signIn("Taylor"); await t.menu("Office"); await t.confirm(); await t.tap(/^Honors Weekend/); await t.tap("Scan"); await t.look("scan"); await t.fill("Or type the pass code", "IMA:R-1042-2"); await t.seen(t.p.getByRole("button", { name: "Check in", exact: true })).last().click(); await t.sees("Checked in: Quinn T."); await t.tap("Close", 1);
    await t.tap(/^Check in all/); await t.sees("All here"); await t.sees("Must see someone at the desk first"); await t.look("desk");
    // The list kept for no signal holds this event and no lodging, and goes at sign-out.
    const kept = () => t.p.evaluate(() => localStorage.getItem("desk-list") ?? ""); assert.match(await kept(), /Honors Weekend/); assert.doesNotMatch(await kept(), /Dorm room|IMA:|Women/);
    await t.p.waitForTimeout(1500); const saved = await t.p.evaluate(() => localStorage.getItem("saved-screens") ?? ""); assert(saved.length > 100 && !saved.includes("Quinn T."), "the check-in list is not in the saved screens");
    await t.signIn("Dana"); assert.equal(await kept(), "", "the check-in list goes at sign-out"); await t.done();
  },
  async directorAttendance() {
    const t = await person("phone"); await t.signIn("Dana"); await t.menu("My Club"); await t.confirm(); await t.sees("Who’s here today"); await t.look("club");
    await t.seen(t.p.getByRole("checkbox")).first().click(); await t.tap("Save attendance"); await t.sees("Attendance saved."); await t.pick("Riverton Adventurers"); await t.pick("Parade practice"); await t.sees("0 of 5"); await t.look("two-meetings");
    // With no signal each meeting waits by itself, and shows what was marked.
    await t.menu("Me"); await t.tap(/^Practice with no signal/); await t.tap("Try with no signal"); await t.tap("Back"); await t.menu("My Club");
    await t.tick(/^Jordan R/); await t.tap("Save attendance"); await t.sees("Waiting to send"); await t.sees(/^1 of 5 marked here/);
    await t.pick("Adventurer meeting"); await t.sees("4 of 5"); await t.tick(/^Remy S/); await t.tap("Save attendance"); await t.sees(/^5 of 5 marked here/); await t.look("meetings-waiting");
    await t.menu("Me"); await t.tap(/^Practice with no signal/); await t.tap("Signal is back"); await t.sees("Everything has been sent."); await t.tap("Back"); await t.menu("My Club"); await t.sees("5 of 5"); await t.pick("Parade practice"); await t.sees("1 of 5");
    await t.menu("Community"); await t.pick("Feed"); while (await t.seen(t.p.getByRole("button", { name: "Show older posts" })).count()) { await t.tap("Show older posts"); await t.p.waitForTimeout(400); } await t.look("older-posts"); await t.done();
  },
  async staffNotes() {
    const t = await person("phone"); await t.signIn("Pat"); await t.menu("Campers"); await t.confirm(); await t.tap("Behavior note"); await t.pick("Sky M."); await t.fill("What did you see?", "Helped a new camper settle in."); await t.look("behavior-note"); await t.tap("Send note"); await t.sees("Sent.");
    await t.tap("Incident"); await t.pick("Injury"); await t.pick("Staff or a visitor"); await t.fill("What happened?", "A visitor tripped on the dock."); await t.fill("What did you do?", "First aid"); await t.look("incident"); await t.tap("Send report"); await t.sees("Sent to the camp director."); await t.sees("A visitor tripped on the dock."); await t.look("incident-sent");
    // Another counselor's report is not theirs to see. The director sees it, and is told about it.
    await t.signIn("Kim"); await t.menu("Campers"); await t.confirm(); await t.pick("Past reports"); await t.sees("None yet. Each one you send shows here."); assert.equal(await t.seen(t.p.getByText(/tripped on the dock/)).count(), 0);
    await t.signIn("Skyler"); await t.pick("Camp"); await t.sees("1 new report to read"); await t.tap(/^Alerts, \d+ new/); await t.look("incident-alert"); await t.tap(/^A new incident report is ready to read/); await t.confirm(); await t.sees("A visitor tripped on the dock."); await t.p.waitForTimeout(4000); await t.look("incident-director"); await t.tap("Mark read"); await t.sees("Read"); await t.done();
  },
  async noCamperList() {
    // With no signal and no list on the device yet, the form says why nobody can be chosen.
    const t = await person("phone"); await t.signIn("Pat"); await t.menu("Me"); await t.tap(/^Practice with no signal/); await t.tap("Try with no signal"); await t.tap("Back");
    await t.menu("Today"); await t.tap("Incident"); await t.confirm(); await t.sees(/The list of campers could not load/); await t.look("no-camper-list");
    await t.menu("Me"); await t.tap(/^Practice with no signal/); await t.tap("Signal is back"); await t.tap("Back"); await t.menu("Today"); await t.tap("Incident"); await t.p.waitForTimeout(400); const again = t.seen(t.p.getByRole("button", { name: "Try again" })); if (await again.count()) await again.first().click({ timeout: 1500 }).catch(() => {}); /* it may load by itself first */ await t.pick("Sky M."); await t.done();
  },
  async nurseMessage() {
    const t = await person("phone"); await t.signIn("Morgan"); await t.menu("Camp"); await t.tap("Messages"); await t.pick("Camp nurse"); await t.pick("Riley"); await t.fill("Message", "Riley has a bee sting plan."); await t.tap("Send"); await t.sees("Camp nurse"); await t.fill("Reply", "It is in the blue bag."); await t.tap("Send", 1); await t.sees("It is in the blue bag."); await t.look("nurse-message");
    await t.p.waitForTimeout(1500); const saved = await t.p.evaluate(() => localStorage.getItem("saved-screens") ?? ""); assert(saved.length > 100 && !/bee sting|blue bag/.test(saved), "messages to the nurse are not in the saved screens"); await t.done();
  },
  async olderMessages() {
    const t = await person("phone"); await t.signIn("Dana"); await t.menu("Community"); await t.pick("Chats"); await t.tap(/^Directors lounge/); await t.sees("Does anyone have a spare canopy");
    const first = t.p.getByText("Welcome to the Directors lounge. Ask anything here."); assert.equal(await first.count(), 0, "the chat opens on the newest messages");
    for (let i = 0; i < 40 && !await first.count(); i++) { const more = t.seen(t.p.getByRole("button", { name: "Show older messages" })); if (await more.count()) await more.first().click().catch(() => {}); await t.p.waitForTimeout(150); }
    await first.first().scrollIntoViewIfNeeded(); await t.look("older-messages"); await t.done();
  },
  async signInAndFirstChats() {
    const t = await person("phone"); await t.seen(t.p.getByRole("button", { name: "Sign in", exact: true })).first().click(); await t.sees("Choose someone to try"); await t.look("sign-in");
    assert.equal(await t.seen(t.p.getByRole("button", { name: "Sign in", exact: true })).count(), 0, "the sign-in page does not offer itself");
    await t.tap(/^Morgan Reed/); await t.menu("Community"); await t.sees("Riverton families"); await t.done();
    // Signing out brings the visitor's page back, with its events.
    const away = await person("phone"); await away.signIn("Morgan"); await away.tap(/Open my page$/); await away.tap("Sign out"); await away.seen(away.p.getByRole("button", { name: "Sign out" })).last().click(); await away.sees("Iowa-Missouri Conference"); await away.sees("Honors Weekend"); await away.done();
    const out = await person("phone"); await out.p.goto(`${base}/notices`); await out.sees("Sign in to see your alerts."); await out.look("alerts-signed-out"); await out.done();
  },
  ...Object.fromEntries(["small", "tablet"].map((size) => [`manyClubs ${size}`, async () => {
    const t = await person(size); await t.signIn("Jamie"); await t.sees("Check on your clubs"); await t.tap("See the clubs"); await t.confirm(); await t.sees("Pathfinder clubs · 3");
    assert.equal(await t.seen(t.p.getByText(/Oak Bend/)).count(), 0, "an area coordinator sees only their ministry");
    await t.tap(/^Maple Hollow Pathfinders\. Monthly Record for/); await t.sees("Fern A."); await t.sees(/On the waitlist/); await t.look("one-club"); await t.tap("Back");
    await t.fill("Club or church", "cedar"); await t.tap(/^Cedar Hill Pathfinders\. Cedar/); await t.sees(/5 people signed up, not confirmed yet/);
    const saved = await t.p.evaluate(() => localStorage.getItem("saved-screens") ?? ""); assert(saved.length > 100 && !saved.includes("Ari P."), "member names are not in the saved screens");
    await t.tap("Back"); await t.signIn("Reese"); await t.menu("Clubs"); await t.confirm(); await t.sees("Look at the clubs"); await t.look("start-view");
    assert.equal(await t.seen(t.p.getByText(/Cedar Hill/)).count(), 0, "no clubs before the view starts");
    await t.tap("Start two-hour view"); await t.sees(/^View only until/); await t.pick("Adventurer"); await t.sees(/^Prairie Lane/); await t.look("every-club");
    if (size === "small") { await t.menu("Me"); await t.pick("Largest"); await t.menu("Clubs"); await t.sees(/^View only until/); await t.seen(t.p.getByText(/^View only until/)).scrollIntoViewIfNeeded(); const stop = await t.seen(t.p.getByRole("button", { name: "Stop viewing" })).boundingBox(); assert(stop.x + stop.width <= 290, "the buttons stay inside the yellow bar"); if (process.env.SHOTS) await t.p.screenshot({ path: `${process.env.SHOTS}/club-view-largest.png` }); await t.menu("Me"); await t.pick("Normal"); await t.menu("Clubs"); }
    await t.tap(/^Prairie Lane/); await t.sees("Lane B."); await t.tap("Stop viewing"); await t.sees("Look at the clubs"); assert.equal(await t.seen(t.p.getByText("Lane B.")).count(), 0, "names go when the view ends");
    await t.tap("Start two-hour view"); await t.sees("Lane B."); await t.tap("Back"); await t.menu("Home"); await t.sees("2 clubs have a report past due");
    await t.done();
  }])),
  async bothJobs() {
    const t = await person("phone"); await t.signIn("Skyler"); await t.sees("Check on your clubs"); assert.equal(await t.seen(t.p.getByText(/have a report past due/)).count(), 0, "past due waits for the second step"); await t.sees("More is waiting in camp"); await t.look("both-clubs");
    assert.equal(await t.seen(t.p.getByText(/medicine|health/i)).count(), 0, "no camp health on the clubs side");
    await t.menu("Clubs"); await t.confirm(); await t.sees("Every club · 6"); await t.look("both-clubs-page");
    await t.pick("Camp"); await t.sees("Today at camp"); await t.look("both-camp"); assert.equal(await t.seen(t.p.getByRole("tab", { name: "Clubs" })).count(), 0);
    assert.match(await t.p.evaluate(() => JSON.stringify(localStorage)), /side[^}]{0,8}camp/, "the last side is remembered"); await t.menu("Arrive"); await t.menu("Today"); await t.sees("Today at camp");
    // A link to the other side takes the menu with it.
    await t.tap(/^2 clubs have a report past due/); await t.seen(t.p.getByRole("tab", { name: "Clubs" })).waitFor(); await t.done();
  },
  async alerts() {
    // What one person does reaches the bell of the next one on this phone, and opens the right page.
    const t = await person("small"), bell = () => t.seen(t.p.getByRole("button", { name: /^Alerts/ })).first().click();
    await t.signIn("Morgan"); await t.menu("Camp"); await t.tap("Messages"); await t.pick("Riley"); await t.fill("Message", "Can Riley call home?"); await t.tap("Send"); await t.sees("Can Riley call home?");
    await t.signIn("Sam"); await bell(); await t.sees("A family sent camp a message."); await t.look("alerts-camp"); await t.tap(/^A family sent camp a message/); await t.sees("Can Riley call home?");
    await t.signIn("Dana"); await t.menu("Community"); await t.pick("Chats"); await t.tap(/^Directors lounge/); await t.fill("Message", "We have a canopy."); await t.tap("Send"); await t.sees("We have a canopy.");
    await t.signIn("Skyler"); await bell(); await t.sees("New messages in Directors lounge."); await t.look("alerts-both"); await t.tap(/^New messages in Directors lounge/); await t.sees("We have a canopy.");
    await bell(); await t.sees("New messages in Directors lounge."); assert.equal(await t.seen(t.p.getByRole("button", { name: /^New messages in Directors lounge.*New$/ })).count(), 0, "reading the chat reads its alert"); await t.done();
  },
  async ownLook() {
    // One phone, two people: each keeps their own words and colors.
    const t = await person("phone"), look = () => t.seen(t.p.getByText("How it looks")).first().evaluate((e) => { const { fontSize, color } = getComputedStyle(e); return `${fontSize} ${color}`; });
    await t.signIn("Pat"); await t.menu("Me"); const plain = await look(); await t.pick("Largest"); await t.pick("Dark"); const pat = await look(); assert.notEqual(pat, plain); await t.look("own-look");
    await t.signIn("Skyler"); await t.menu("Me"); assert.equal(await look(), plain, "the next person starts with normal words and colors"); await t.pick("Large");
    await t.signIn("Pat"); await t.menu("Me"); assert.equal(await look(), pat, "the first person gets their own look back"); await t.done();
  },
  async teen() {
    const t = await person("phone"); await t.signIn("Jo"); await t.menu("Community"); assert.equal(await t.seen(t.p.getByRole("radio", { name: "Feed" })).count(), 0, "teens have no event feed");
    await t.tap(/^TLT team/); await t.tap("I agree"); await t.sees("Their parents can read it."); await t.look("teen-chat"); await t.done();
  },
};

const all = [...Object.entries(jobs), ...Object.keys(sizes).map((s) => [`tour ${s}`, () => tour(s)]), ["tour dark", () => tour("phone", { colorScheme: "dark" })]];
const only = process.env.ONLY;
await Promise.all([0, 1, 2, 3].map(async () => { for (let next; (next = all.shift());) { const [name, run] = next; if (only && !name.includes(only)) continue; const at = Date.now(); try { await run(); console.log(`ok    ${name} (${Math.round((Date.now() - at) / 1000)}s)`); } catch (e) { if (process.env.SHOTS) await Promise.all(browser.contexts().map((c, i) => c.pages()[0]?.screenshot({ path: `${process.env.SHOTS}/FAILED-${name}-${i}.png` }).catch(() => {}))); problems.push(`${name}: ${e.message.split("\n").slice(0, 3).join(" ")} ${e.stack?.match(/walk\.mjs:\d+:\d+/g)?.slice(0, 3).join(" ")}`); console.log(`FAIL  ${name}`); } } }));
await browser.close(); server.close();
console.log(`${looks} screens looked at.`);
if (problems.length) { console.log([...new Set(problems)].join("\n")); process.exit(1); }
