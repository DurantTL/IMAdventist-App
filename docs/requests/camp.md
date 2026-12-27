# Request to the camp project

_Paste this into the IMCamp project's chat._

The phone app is started in `DurantTL/IMAdventist-App` (a public repository, so nothing from the camp repository was copied into
it). It runs on made-up data and needs an app API from the camp system. Please review the proposal. Caleb decides what gets built
and when.

**Read:** `docs/API-CONTRACT.md` (the section "Camp Heritage camp system") and `docs/SIGN-IN.md` there. The shapes are in
`src/contract/camp.ts` as zod schemas you can copy.

**Needed first**

1. An app address such as `/api/app/v1` that takes a bearer token and answers each request in the contract. The rules you
   already have can stay where they are, behind it.
2. `POST /session`: accept a token from the sign-in system and give back a camp token with camp's own roles. This waits on the
   sign-in choice. The rest can be built with a test token.
3. For families: `info` (public text, packing list, day plan, and the photo and care statements, each with a version), `children`, sign-up, activities, pickup, packing, photo choice, store limit, messages, news, notices, alerts, child pictures and a
   `web-link` to the health form, which is filled in and signed on the camp website.
4. For staff: `today`, `campers`, check-in, check-out, undo, medicines, the whole health form with
   corrections, nurse log, changes, incidents and behavior notes.
5. `rid`: do each one once, and give the first answer again when it comes twice. Work may arrive late.

**Please check these against your rules**

- Every medicine on the form is counted before check-in, whoever checks the camper in. Medicines go back before going home, as a
  request of their own, so the office can finish both.
- A planned dose already recorded for that day is refused. An as-needed medicine can be given again, but not twice from the same
  look at the screen (`seen`). Undo goes back to the dose before it, with the time that one was given, and not the time of the undo.
- The nurse and camp director see every answer on the health form. An empty answer means nobody answered. The three answers staff
  can correct go together, and none may be empty.
- At check-in the parent reads camp's care statement, with the camper's name in it, before typing their name. The version they read
  is sent with it.
- At the desk, `filledIn` can hold a signature, an activity and a photo choice. An unfinished health form is finished by the family
  on the website, and check-in waits for it.
- `familyTold` only records that the family has been told. It sends nothing.
- Updates, notices, alerts and staff to-dos never name a health matter or the nurse. Text that does is reworded before it is sent.
  `docs/ALERTS.md` lists who gets an alert, for what, and the page it opens.
- `countMedicines` carries `seen`, so a late count cannot undo a newer one.
- Places are counted for each village. A week people apply for opens on the website. In a household week a grown-up signs up first.
- Work sent late carries `doneAt`, the time it was done on the device.
- Each job's view of a camper: the office gets no health details, a counselor gets allergies, food needs and limits.
- The app keeps no health information and no messages with camp in its saved screens. An unsent message to the nurse is treated like
  unsent health work. Unsent health work is held in memory only, until a rule for tablets is
  approved.
- What is missing: weeks for next summer, rentals, store sales and handing the tablet to a family. Say which ones the
  app needs.

**Not decided, so the app does not settle them**

- Whether a dose or visit that arrives after the camper went home is accepted. Today it is refused and stays on the app's list of
  work that needs a look.
- Whether camp keeps `doneAt` beside the arrival time.
- Whether staff can correct every answer on the form, with the old answer and a reason kept.
- Whether incidents get more kinds than injury, illness, behavior and safety.
- Whether staff can read incident reports in the app. In practice mode the camp director reads every report, and anyone else sees only
  the ones they sent. The director gets an alert that a report is ready, with no name and no details.
- Whether the app can hold a place before payment.
- Whether a nurse visit can send the family an update that camp will call.

**Health information never goes from camp to a club through the app.** The parent's own transfer is not built, and waits on both health
rules.
