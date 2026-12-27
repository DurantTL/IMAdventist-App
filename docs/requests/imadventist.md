# Request to the IMAdventist project

_Paste this into the IMAdventist project's chat._

The phone app is started in `DurantTL/IMAdventist-App`. It runs on made-up data and needs an app API from IMSDA-Events. Please
review the proposal and plan it as issues. Caleb decides what gets built and when.

**Read:** `docs/API-CONTRACT.md` (the section "IMAdventist: events, clubs and community") and `docs/SIGN-IN.md` in that
repository. The shapes are in `src/contract/events.ts` as zod schemas you can copy.

**Needed first, for events and leader chats**

1. An app address such as `/api/app/v1`, using a bearer token and not the website cookie. It is separate from the partner API and
   its keys.
2. `POST /session`: accept a token from the sign-in system, match the attendee account, and give back a short IMSDA Events token.
   This waits on the sign-in choice. Everything else can be built and tested with a test token.
3. Read: `me`, `home`, `events`, one event, `registrations` with pass codes, `notices`.
4. Do: `register`. Every event starts with `registerHere` off, so sign-up opens the website form.
5. `web-link`: a link that works once, lasts about a minute, opens a named page signed in, and still asks for the second step.
6. Community and groups: the same rules as `modules/community` and `modules/club-chat`, called from the app address. No
   author's ID is sent to the phone. Blocking looks new: it names a post or message, and both app stores ask for it.
7. `devices`: Apple and Google alerts beside web push, with the same "something is new" wording. `docs/ALERTS.md` lists who
   gets an alert, for what, and the page it opens.
8. `DELETE /me`: account deletion a person can start themselves.

**Later:** My Club quick jobs, family (slips open on the website), classes, event desk, review queue. Until a part is ready,
answer `NOT_AVAILABLE` and the app hides it.

**Later, for leaders over many clubs** (a new part of the proposal, not agreed yet): three roles in `me` (`areaCoordinator`,
`youthAdmin`, `clubsAdmin`; one person can hold several), `areaClubs` and `areaClub`, and `desks`, the events a person may check people in for. The
check-in list needs the second step, and carries no money or pass codes. A youth admin starts the same recorded
two-hour, view-only view as on the website first (`clubView`, `startClubView`, `stopClubView`). Starting again ends the old
view and gives a new two hours. The view ends with the staff sign-in, so that part waits on the sign-in choice. Each follows what
that role can already see on the website. These people sign in there in different ways, so this waits on the sign-in choice.

**Changed after your second review.** Check-in sends the time it was made and gets an answer for each person, and a person can be
marked "must see someone at the desk". Each month names its own report. A club with several teams shows the sign-up that is
furthest along: confirmed, submitted, waitlisted, draft, then cancelled. A word the app doesn't know reads as `other`.
Attendance names the meeting note it changes, and a second note for a day is made on the website. A mark already in the
honor record is locked. The phone keeps the check-in list for the last event opened, until that event ends.

**Please tell us** which shapes don't fit what you have, whether a parent account can be linked to its children yet, and anything
in the contract that breaks one of your rules. Say so in the project and not in a public issue if it is about security.
