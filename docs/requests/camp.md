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
3. For families: `info`, `children`, sign-up, activities, pickup, packing, photo choice, store limit, messages, and the health form
   behind a second step.
4. For staff: `today`, `campers`, check-in, check-out, undo, medicines, nurse log, changes and incidents.
5. `rid`: do each one once. Work may arrive late or twice.

**Please check these against your rules**

- When someone who may not see medicines checks a camper in, the nurse gets a "medicines to count" list, and the camper can't go home
  until they are counted.
- A dose already recorded today is refused, so two tablets can't record it twice. A medicine given more than once a day needs one entry
  for each time.
- Each job's view of a camper: the office gets no health details, a counselor gets allergies, food needs and limits.
- The app keeps no health information and no messages with camp in its saved screens. An unsent message to the nurse is treated like
  unsent health work. Unsent health work is held in memory only, until a rule for tablets is
  approved.
- What is missing: weeks for next summer, rentals, store sales, behavior notes and handing the tablet to a family. Say which ones the
  app needs.

**Health information never goes from camp to a club through the app.** The parent's own transfer is not built, and waits on both health
rules.
