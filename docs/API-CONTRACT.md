# What the app asks each system for

Written by `npm run contract` from `src/contract/`. Do not edit by hand. The wording is a proposal until each system's
project agrees to it.

## Rules for both systems

- **Addresses.** One base address for each system, such as `https://<system>/api/app/v1`. HTTPS only.
- **Who is asking.** `Authorization: Bearer <token>`. The token is that system's own, made after sign-in
  ([SIGN-IN.md](SIGN-IN.md)). Cookies are not used, so the website's same-origin checks do not apply here.
- **The system decides.** Every request is checked on the server. The app hides buttons only to be tidy.
- **Input.** Parts of the path come from the input. The rest is the query for `GET` and a JSON body for everything else.
- **A "no".** Any 4xx answer is `{ "error": { "code": "...", "message": "..." } }`. The message is shown to the person as it
  is, so write it in plain language. Codes the app acts on:

  | Code | Status | What the app does |
  | --- | --- | --- |
  | `SIGN_IN_REQUIRED` | 401 | Renews the sign-in once, then asks the person to sign in |
  | `SIGN_IN_STEP_REQUIRED`, `ACCOUNT_ON_HOLD` | 403 | Shows the message. Unsent work is kept and tried again later |
  | `STEP_UP_REQUIRED` | 403 | Asks for the second step, then asks again |
  | `CLUB_VIEW_REQUIRED` | 403 | Closes the club pages and offers to start a view |
  | `NOT_AVAILABLE` | 404 | Hides that part of the app until the next sign-in |
  | `AGREEMENT_REQUIRED`, `CONDUCT_REQUIRED` | 409 | Shows the message |
  | `USE_WEBSITE` | 409 | Opens the website page for it |
  | `CONFLICT` | 409 | Shows the message and loads what is there now |
  | `RATE_LIMITED` | 429 | Waits as long as `Retry-After` says before asking that system anything |

- **Parts that are not on yet.** Feature switches can start off. Answer 404 `NOT_AVAILABLE` until a part is ready.
- **Sent late.** An input with a `rid` may arrive long after it was made, or twice. Do each `rid` once for each person and
  give the first answer again. Late work can be refused, such as for another day or after someone else did it. The app
  shows the person the message and keeps the work on a list until they have dealt with it.
- **Second step.** It counts for 15 minutes. What is marked second step always needs one. For health information the system
  decides: the app asks for the second step when the answer is `STEP_UP_REQUIRED`.
- **Changes.** Adding a field is safe. Removing or renaming one needs a new version, because old apps stay on phones.
  Where a list says `other`, an old app reads a new word as that. Camp health requests have no such fallback, so a new
  word there needs a new version too.
- **Health information never moves from one system to the other.** The app never copies it across.

## IMAdventist: events, clubs and community

### `GET /me`

**me**. The signed-in person and what they do here. Roles decide which buttons show; the system still checks every request. Leave out `parent` until a parent can be linked to a child. How conference staff jobs are listed waits on the sign-in choice.

Answer

```
{
  id: string
  name: string
  email: string
  phone: string
  roles: ["director" | "parent" | "teen" | "teacher" | "music" | "staff" | "areaCoordinator" | "youthAdmin" | "clubsAdmin"]
  roleText: string
  history: [{ id: string, title: string, when: string }]
}
```

### `PUT /me`

**saveMe**. Change my phone number.

Input

```
{ phone: string }
```

Answer

```
{ ok: true }
```

### `DELETE /me`

**deleteAccount**. Starts account deletion from inside the app. Both app stores require this. Answer `NOT_AVAILABLE` until it is decided which records are kept.

Answer

```
{ ok: true, doneBy: string }
```

### `GET /home`

**home**. New work for the website. What needs this person, most urgent first. Leave out anything about clubs a leader looks after: the app adds that itself from `areaClubs`, after the second step.

Answer

```
{
  greeting: string
  todos: [{
    id: string
    title: string
    detail: string
    action: string
    icon: string
    link: string  // An app path such as /club/signups, or web:reports for a page on the website
  }]
}
```

### `GET /events`

**events** (no sign-in needed). Upcoming public events. `myRegistrationId` is null when signed out.

Input

```
{ q?: string }
```

Answer

```
{
  events: [{
    id: string
    name: string
    place: string
    startsAt: string
    endsAt: string
    timezone: string
    image: string  // An https address, or empty. Practice data names a picture that ships in the app
    summary: string
    priceText: string
    registration: "open" | "soon" | "waitlist" | "closed" | "full"
    registerHere: boolean  // False when sign-up needs the website's form. Every event starts that way
    communityOpen: boolean
    myRegistrationId: string | null
  }]
}
```

### `GET /events/:eventId`

**event** (no sign-in needed). One event with its schedule and information pages.

Input

```
{ eventId: string }
```

Answer

```
{
  id: string
  name: string
  place: string
  startsAt: string
  endsAt: string
  timezone: string
  image: string  // An https address, or empty. Practice data names a picture that ships in the app
  summary: string
  priceText: string
  registration: "open" | "soon" | "waitlist" | "closed" | "full"
  registerHere: boolean  // False when sign-up needs the website's form. Every event starts that way
  communityOpen: boolean
  myRegistrationId: string | null
  lodging: [{
    id: string
    label: string
    left: integer | null  // Empty when the number is not known or not shared
  }]
  schedule: [{ id: string, day: string, time: string, title: string, place: string }]
  pages: [{
    id: string
    title: string
    blocks: [any]  // Plain words, in order. The app leaves out a type it does not know
  }]
  webUrl: string
}
```

### `GET /registrations`

**registrations**. My sign-ups and passes. Kept on the device so a pass opens without a signal.

Answer

```
{
  registrations: [{
    id: string
    eventId: string
    eventName: string
    startsAt: string
    endsAt: string
    place: string
    label: string
    status: "submitted" | "confirmed" | "waitlisted" | "cancelled" | "other"
    people: [{
      id: string
      name: string
      pass: string  // What the pass QR code holds, or empty when there is no pass yet
      checkedInAt: string | null
    }]
    lodging: string
    totalCents: integer | null  // Both amounts are empty when someone else is billed
    paidCents: integer | null
    payText: string  // Who pays, in words, such as Your church is billed. Empty when the amounts say it
  }]
}
```

### `POST /events/:eventId/registrations`

**register**. A simple sign-up, for an event with `registerHere`. For any other, answer 409 `USE_WEBSITE` and the app opens the website form. Start with that answer for every event.

Input

```
{
  eventId: string
  people: [{ first: string, last: string, adult: boolean }]
  lodgingId: string | null
  rid: string
}
```

Answer

```
{
  id: string
  eventId: string
  eventName: string
  startsAt: string
  endsAt: string
  place: string
  label: string
  status: "submitted" | "confirmed" | "waitlisted" | "cancelled" | "other"
  people: [{
    id: string
    name: string
    pass: string  // What the pass QR code holds, or empty when there is no pass yet
    checkedInAt: string | null
  }]
  lodging: string
  totalCents: integer | null  // Both amounts are empty when someone else is billed
  paidCents: integer | null
  payText: string  // Who pays, in words, such as Your church is billed. Empty when the amounts say it
}
```

### `POST /web-link`

**webLink**. A short-lived link that works once and opens the website already signed in. Two-step sign-in still applies there.

Input

```
{
  to: string  // A named destination, never a raw address: pay:<registrationId>, register:<eventId>, slip:<slipId>, requests, club:roster, club:reports, club:signups, club:forms, club:money, music, records, area:records, area:club:<clubId>, youth. The system picks the page that fits the person's role
}
```

Answer

```
{ url: string, expiresAt: string }
```

### `GET /community`

**feed**. One page of posts from the communities this person belongs to, newest first. Pinned posts come first, on the first page only. Posts by blocked people are left out.

Input

```
{ eventId?: string, topic?: "GENERAL" | "QUESTIONS" | "RIDES" | "PRAYER", before?: string }
```

Answer

```
{
  posts: [{
    id: string
    author: { name: string }
    isOwn: boolean
    body: string  // Empty unless `state` is shown
    createdAt: string
    state: "shown" | "deleted" | "hidden"
    edited: boolean
    eventId: string
    eventName: string
    topic: "GENERAL" | "QUESTIONS" | "RIDES" | "PRAYER"
    pinned: boolean
    amens: integer
    amen: boolean
    reported: boolean
    canReply: boolean
    replies: [{
      id: string
      author: { name: string }
      isOwn: boolean
      body: string  // Empty unless `state` is shown
      createdAt: string
      state: "shown" | "deleted" | "hidden"
      edited: boolean
    }]
  }]
  olderThan: string | null  // Send this as `before` to get the next page. Empty on the last page
  spaces: [{
    eventId: string
    name: string
    closesAt: string
    paused: boolean  // Staff have paused new posts. Reading still works
    conduct: string
    conductVersion: integer
    accepted: boolean  // This person accepted this version
  }]
}
```

### `POST /community/:eventId/conduct`

**acceptConduct**. Accept this version of the community rules before posting. Answer 409 `CONFLICT` when the rules have changed since.

Input

```
{ eventId: string, version: integer }
```

Answer

```
{ ok: true }
```

### `POST /community/:eventId/posts`

**post** (may be sent late, once per `rid`). A post, or a reply when `parentId` is set.

Input

```
{
  eventId: string
  body: string
  topic: "GENERAL" | "QUESTIONS" | "RIDES" | "PRAYER"
  parentId: string | null
  rid: string
}
```

Answer

```
{ ok: true }
```

### `POST /community/:eventId/posts/:postId/amen`

**amen**. Say or take back Amen.

Input

```
{ eventId: string, postId: string, on: boolean }
```

Answer

```
{ ok: true }
```

### `DELETE /community/:eventId/posts/:postId`

**deletePost**. Delete my own post or reply.

Input

```
{ eventId: string, postId: string }
```

Answer

```
{ ok: true }
```

### `POST /community/:eventId/posts/:postId/report`

**reportPost**. Send a post to the people who review reports.

Input

```
{
  eventId: string
  postId: string
  reason: "CONDUCT" | "HARASSMENT" | "PRIVACY" | "SPAM" | "OTHER"
  detail: string
}
```

Answer

```
{ ok: true }
```

### `GET /groups`

**groups**. My standing groups, and groups I may ask to join. The same rules as club group chat on the website.

Answer

```
{
  groups: [{
    id: string
    name: string
    description: string
    unread: integer
    preview: string
    lastAt: string | null
    muted: boolean
    closed: boolean
    needsParent: boolean  // True for a teen until a parent gives permission. The group shows, and does not open
  }]
  open: [{ id: string, name: string, description: string, requested: boolean }]
  agreement: { version: integer, body: string, accepted: boolean } | null  // Empty when there is none to accept
  notices: [{ id: string, group: string, text: string, appeal: string }]  // What this person must know about a group, such as a message that was taken down. `appeal` says how to ask for another look, or is empty
}
```

### `POST /groups/agreement`

**acceptAgreement**. Accept the current chat agreement.

Input

```
{ version: integer }
```

Answer

```
{ ok: true }
```

### `POST /groups/:groupId/requests`

**askToJoin**. Conference staff approve each person.

Input

```
{ groupId: string, version: integer }
```

Answer

```
{ ok: true }
```

### `GET /groups/:groupId`

**conversation**. One page of messages, oldest first: the newest page, or with `before`, the page just before that message. `olderThan` is the oldest message on this page, to send as the next `before`, or null when nothing is older. Reading does not mark the group read: `readGroup` does.

Input

```
{ groupId: string, before?: string }
```

Answer

```
{
  group: {
    id: string
    name: string
    description: string
    closed: boolean
    announcementsOnly: boolean
    hasMinors: boolean
  }
  me: {
    admin: boolean
    muted: boolean
    canSend: boolean
    waiting: boolean
    readOnly: boolean  // A parent reading their teen's group
    notify: "ALL" | "ANNOUNCEMENTS" | "OFF"
  }
  memberCount: integer
  pinned: [{
    id: string
    author: { name: string }
    isOwn: boolean
    createdAt: string
    state: "shown" | "deleted" | "hidden"
    body: string
    pinned: boolean
    reported: boolean
    replyTo: { id: string, authorName: string, snippet: string } | null
    reactions: [{ key: "like" | "love" | "pray" | "laugh" | "celebrate", count: integer, mine: boolean }]
  }]  // Every pinned message, oldest first, whichever page it is on
  messages: [{
    id: string
    author: { name: string }
    isOwn: boolean
    createdAt: string
    state: "shown" | "deleted" | "hidden"
    body: string
    pinned: boolean
    reported: boolean
    replyTo: { id: string, authorName: string, snippet: string } | null
    reactions: [{ key: "like" | "love" | "pray" | "laugh" | "celebrate", count: integer, mine: boolean }]
  }]
  olderThan: string | null
}
```

### `POST /groups/:groupId/read`

**readGroup**. This person has seen everything up to this message. An older message than last time changes nothing.

Input

```
{ groupId: string, messageId: string }
```

Answer

```
{ ok: true }
```

### `POST /groups/:groupId/messages`

**send** (may be sent late, once per `rid`). Send a message.

Input

```
{ groupId: string, body: string, replyToId: string | null, rid: string }
```

Answer

```
{ ok: true }
```

### `POST /groups/:groupId/messages/:messageId/reactions`

**react**. Add or remove a reaction.

Input

```
{
  groupId: string
  messageId: string
  reaction: "like" | "love" | "pray" | "laugh" | "celebrate"
  on: boolean
}
```

Answer

```
{ ok: true }
```

### `DELETE /groups/:groupId/messages/:messageId`

**deleteMessage**. Delete my own message. A reported message is kept for reviewers until the report is closed.

Input

```
{ groupId: string, messageId: string }
```

Answer

```
{ ok: true }
```

### `POST /groups/:groupId/messages/:messageId/pin`

**pinMessage**. Group admins only.

Input

```
{ groupId: string, messageId: string, pinned: boolean }
```

Answer

```
{ ok: true }
```

### `POST /groups/:groupId/messages/:messageId/report`

**reportMessage**. Report a message.

Input

```
{
  groupId: string
  messageId: string
  reason: "CONDUCT" | "HARASSMENT" | "PRIVACY" | "SPAM" | "OTHER"
  detail: string
}
```

Answer

```
{ ok: true }
```

### `PUT /groups/:groupId/notify`

**groupNotify**. Which messages alert this person.

Input

```
{ groupId: string, level: "ALL" | "ANNOUNCEMENTS" | "OFF" }
```

Answer

```
{ ok: true }
```

### `POST /groups/:groupId/leave`

**leaveGroup**. Leave a group.

Input

```
{ groupId: string }
```

Answer

```
{ ok: true }
```

### `GET /blocks`

**blocks**. People I have blocked.

Answer

```
{
  people: [{
    id: string  // The block, not the person
    name: string
  }]
}
```

### `POST /blocks`

**block**. Hide everything by whoever wrote this post or message. No person's id is sent to the phone. Both app stores require blocking for posts by users.

Input

```
{ from: any }
```

Answer

```
{ ok: true }
```

### `DELETE /blocks/:blockId`

**unblock**. Show that person again.

Input

```
{ blockId: string }
```

Answer

```
{ ok: true }
```

### `GET /notices`

**notices**. New work for the website. The bell list, newest first.

Answer

```
{ notices: [{ id: string, text: string, at: string, read: boolean, link: string }] }
```

### `POST /notices/read`

**readNotices**. Mark these read. One that came in while the list was open stays new.

Input

```
{ ids: [string] }
```

Answer

```
{ ok: true }
```

### `PUT /devices`

**saveDevice**. The phone's Apple or Google alert address. `test` means Apple's test alert service. An alert says only that something is new, never the words or a name.

Input

```
{ platform: "ios" | "android", build: "test" | "store", token: string, on: boolean }
```

Answer

```
{ ok: true }
```

### `GET /clubs/mine`

**club** (needs the second step). What a director needs in the hand: today's attendance and what is waiting. Needs the second step. No birth dates, health or contact details.

Answer

```
{
  clubs: [{
    id: string
    name: string
    kind: "pathfinder" | "adventurer" | "other"
    members: [{ id: string, name: string, level: string, slip: boolean }]
    meetings: [{
      id: string
      title: string
      version: string  // Changes each time this note is saved, such as the time it was last saved
      present: [string]  // Members marked here
    }]  // Today's meeting notes. Empty when there is none yet
    signups: [{ id: string, version: integer, child: string, level: string, by: string, relation: string }]
    record: { month: string, status: "not started" | "started" | "sent" | "reviewed" | "other" }
    packet: { eventId: string, eventName: string, ready: integer, total: integer } | null
  }]
}
```

### `PUT /clubs/:clubId/attendance`

**attendance** (needs the second step; may be sent late, once per `rid`). Who is at today's meeting: the whole list each time. Answer 409 `CONFLICT` when someone else saved since that version, or when a new note is asked for and the day has one.

Input

```
{
  clubId: string
  day: string  // YYYY-MM-DD
  meetingId: string | null  // The note this is for. Empty makes the first note of the day. A second one is made on the website
  version: string  // The `version` of that note this was based on, or empty for a new one
  members: [{ id: string, present: boolean }]  // Everyone on the list, here or not
  rid: string
}
```

Answer

```
{ ok: true }
```

### `POST /clubs/:clubId/signups/:signupId`

**answerSignup** (needs the second step). Accept or decline a child's sign-up. Answer 409 `CONFLICT` when it changed since that version, or 409 `USE_WEBSITE` when it must be finished on the website.

Input

```
{ clubId: string, signupId: string, version: integer, accept: boolean }
```

Answer

```
{ ok: true }
```

### `POST /clubs/:clubId/slip-reminder`

**remindSlips** (needs the second step). Later: the app has no button for this yet. Remind the club's own families whose permission slip for one outing is missing.

Input

```
{ clubId: string, eventId: string }
```

Answer

```
{ families: integer }
```

### `GET /area/view`

**clubView** (needs the second step). Whether this person must start a view before seeing clubs, and when the one they started ends. A youth admin needs one. An area coordinator and a clubs administrator do not.

Answer

```
{
  needed: boolean
  until: string | null  // When the running view ends, or empty when none is running
}
```

### `POST /area/view`

**startClubView** (needs the second step). Starts the same two-hour, view-only coordinator view as the website, and records who started it and when. Starting again ends the running view and gives a new two hours. Signing out ends it, and so does losing the role. It also ends with the staff sign-in, and how the app learns of that waits on the sign-in choice.

Answer

```
{
  needed: boolean
  until: string | null  // When the running view ends, or empty when none is running
}
```

### `DELETE /area/view`

**stopClubView**. Ends the view now, and records it. Fine to call when none is running.

Answer

```
{ ok: true }
```

### `GET /area/clubs`

**areaClubs** (needs the second step). Every club an area coordinator, youth admin or clubs administrator looks after, and no other. Read the limits fresh on every request, and leave out visiting clubs. Answer 403 `CLUB_VIEW_REQUIRED` when `clubView` says one is needed and none is running. Counts only: no member names here.

Answer

```
{
  scope: string  // Which clubs these are, in words: Every club, or Pathfinder clubs
  clubs: [{
    id: string
    name: string
    church: string  // Empty when no church is on file
    kind: "pathfinder" | "adventurer" | "other"
    members: integer  // Everyone on the roster: young people, adults and staff
    months: [{
      month: string  // YYYY-MM
      report: string  // Which report the club sends for this month: Monthly Record or Adventurer report
      status: "not due yet" | "not submitted" | "submitted" | "reviewed" | "other"  // A saved draft is `not submitted`. `reviewed` is a staff mark: send it to a clubs administrator only, and `submitted` to everyone else
      pastDue: boolean  // Not submitted, and its due date has passed. A report that came in after its due date is not past due
    }]  // The last few months, newest first
    next: {
      eventId: string
      name: string
      startsAt: string
      status: "confirmed" | "submitted" | "waitlisted" | "draft" | "cancelled" | "not registered" | "other"  // A club can have several teams. The first of these that any team has wins: confirmed, submitted, waitlisted, draft, cancelled
      going: integer  // People on the club's submitted and confirmed registrations
    } | null  // The next published club event, and this club's registration for it
  }]
}
```

### `GET /area/clubs/:clubId`

**areaClub** (needs the second step). One of those clubs with its member names and class levels, view only. No ages, birth dates, health, guardians or contact details. Answer 404 for a club outside what this person looks after, and 403 `CLUB_VIEW_REQUIRED` as in `areaClubs`.

Input

```
{ clubId: string }
```

Answer

```
{
  id: string
  name: string
  church: string  // Empty when no church is on file
  kind: "pathfinder" | "adventurer" | "other"
  members: integer  // Everyone on the roster: young people, adults and staff
  months: [{
    month: string  // YYYY-MM
    report: string  // Which report the club sends for this month: Monthly Record or Adventurer report
    status: "not due yet" | "not submitted" | "submitted" | "reviewed" | "other"  // A saved draft is `not submitted`. `reviewed` is a staff mark: send it to a clubs administrator only, and `submitted` to everyone else
    pastDue: boolean  // Not submitted, and its due date has passed. A report that came in after its due date is not past due
  }]  // The last few months, newest first
  next: {
    eventId: string
    name: string
    startsAt: string
    status: "confirmed" | "submitted" | "waitlisted" | "draft" | "cancelled" | "not registered" | "other"  // A club can have several teams. The first of these that any team has wins: confirmed, submitted, waitlisted, draft, cancelled
    going: integer  // People on the club's submitted and confirmed registrations
  } | null  // The next published club event, and this club's registration for it
  list: [{
    id: string
    name: string
    as: "youth" | "adult" | "staff" | "other"
    level: string  // Class level, or empty
  }]
}
```

### `GET /family`

**family**. A parent's own children: progress, slips and what is next. A teen gets their own record. No health information. A slip can hold medical questions, so it is read and signed on the website (`slip:<slipId>`) and only its title and state come here. The website has no signed-in page for it yet. Parents see nothing until they can be linked to a child.

Answer

```
{
  children: [{
    id: string
    name: string
    clubName: string
    level: string
    requirementsDone: integer
    requirements: integer
    honors: [string]
    slips: [{ id: string, title: string, due: string, signedAt: string | null, signedBy: string }]
    next: [{ id: string, title: string, when: string }]
  }]
}
```

### `GET /classes`

**classes** (needs the second step). A teacher's classes with students, or a teen's own classes with an empty list of students.

Answer

```
{
  teaching: boolean
  classes: [{
    id: string
    name: string
    eventName: string
    when: string
    place: string
    seats: integer
    marking: "open" | "locked"
    students: [{
      id: string
      name: string
      club: string
      mark: "none" | "here" | "done"
      locked: boolean  // Already in the honor record, so it can't change here
    }]
  }]
}
```

### `POST /classes/:classId/marks`

**markStudent** (needs the second step; may be sent late, once per `rid`). Mark a student here or finished, while `marking` is open and the student is not `locked`.

Input

```
{ classId: string, studentId: string, mark: "none" | "here" | "done", rid: string }
```

Answer

```
{ ok: true }
```

### `GET /desk`

**desks** (needs the second step). The events this person may check people in for, from their check-in permission on each event and not from a role name. An event drops off the day after it ends. Empty for everyone else.

Answer

```
{ events: [{ id: string, name: string, place: string, startsAt: string, endsAt: string }] }
```

### `GET /desk/:eventId`

**desk** (needs the second step). The check-in list, for an event in `desks` only. No money and no pass codes: the system reads a scanned pass itself. The phone keeps this list for the last event opened, to work with no signal: names, parties and check-in state only. It goes when the event ends, at sign-out, and when this request is refused.

Input

```
{ eventId: string }
```

Answer

```
{
  event: { id: string, name: string, place: string, startsAt: string, endsAt: string }
  parties: [{
    id: string
    label: string
    lodging: string
    people: [{
      id: string
      name: string
      checkedInAt: string | null
      seeDesk: boolean  // This person must see someone at the desk first. It never says why
    }]
  }]
}
```

### `POST /desk/:eventId/check-ins`

**deskCheckIn** (needs the second step; may be sent late, once per `rid`). Check people in by list or by a scanned pass, with an answer for each person. One in a party can be turned down while the rest go in. A check-in made before a staff correction, but sent after it, is `not done` and changes nothing.

Input

```
{
  eventId: string
  personIds?: [string]
  pass?: string
  doneAt: string  // When it was done at the desk. It may arrive later
  rid: string
}
```

Answer

```
{
  people: [{
    id: string
    name: string
    result: "in" | "already" | "see desk" | "not done"
    why: string  // For `not done`, in plain words. Otherwise empty
  }]
}
```

### `POST /desk/:eventId/undo`

**deskUndo** (needs the second step). Undo a check-in. This is a staff correction: a check-in made before it can't bring the old state back.

Input

```
{ eventId: string, personId: string }
```

Answer

```
{ ok: true }
```

### `GET /review`

**review** (needs the second step). Reported posts and messages, and people asking to join a group. Conference staff only.

Answer

```
{
  reports: [{
    id: string
    where: string
    author: string
    body: string
    reason: string
    at: string
    deletedByAuthor: boolean
  }]
  requests: [{ id: string, name: string, group: string, role: string }]
}
```

### `POST /review/reports/:reportId`

**closeReport** (needs the second step). Keep the post up, or take it down.

Input

```
{ reportId: string, decision: "keep" | "remove" }
```

Answer

```
{ ok: true }
```

### `POST /review/requests/:requestId/decline`

**declineRequest** (needs the second step). Decline. Approving always happens on the website (`requests`), where the person is matched to their record.

Input

```
{ requestId: string }
```

Answer

```
{ ok: true }
```

## Camp Heritage camp system

### `GET /me`

**me**. Whether this is a camp family account, or a camp job. One account is never both. Camp has no request to delete an account yet: it must first decide which records it keeps.

Answer

```
{
  id: string
  name: string
  family: boolean
  role: "director" | "office" | "nurse" | "counselor" | "kitchen" | "store" | null
  healthOff: boolean  // True when camp has turned the health tools off. The app hides them
}
```

### `GET /info`

**info** (no sign-in needed). Public camp information, with the exact wording a family is asked to agree to.

Answer

```
{
  about: string
  phone: string
  address: string
  weeks: [{
    id: string
    name: string
    ages: string
    minAge: integer
    maxAge: integer
    startsOn: string
    endsOn: string
    seatsLeft: { female: integer, male: integer }  // Each village has its own places
    open: boolean
    text: string
    how: "app" | "website"  // `website` for a week people apply for. `webLink` opens it, and `signUp` answers `USE_WEBSITE`
    household: boolean  // A grown-up in the family signs up before a child can
  }]
  activities: [{
    id: string
    name: string
    rule: string
    minAge: integer
    seatsLeft: { [id]: integer }  // Places left in each week, by week id
  }]
  packing: [string]
  day: [{ time: string, title: string }]
  storeLimits: [integer]  // The daily store limits a family can choose. Whole dollars. 0 means no limit
  wording: {
    photo: { version: integer, text: string }
    care: { version: integer, text: string }  // Camp's statement on care and emergency treatment. The parent reads it before typing their name at check-in
    health: string  // Who sees the health form
  }
}
```

### `GET /news`

**news**. News from camp, newest first: what is for everyone, and what is for a week this family is signed up for.

Answer

```
{
  news: [{
    id: string
    title: string
    text: string
    when: string
    week: string  // The name of the week it is for. Empty when it is for everyone
  }]
}
```

### `GET /notices`

**notices**. Camp's part of the bell list. The app shows it with IMAdventist's. Never name a health matter, or the nurse. Reword any camp text that does before it goes in a notice, an update or an alert.

Answer

```
{ notices: [{ id: string, text: string, at: string, read: boolean, link: string }] }
```

### `POST /notices/read`

**readNotices**. Mark every camp notice read.

Answer

```
{ ok: true }
```

### `PUT /devices`

**saveDevice**. The phone's Apple or Google alert address. `test` means Apple's test alert service. An alert says only that something is new.

Input

```
{ platform: "ios" | "android", build: "test" | "store", token: string, on: boolean }
```

Answer

```
{ ok: true }
```

### `GET /family/children`

**children**. A parent's own children at camp. No health details.

Answer

```
{
  children: [{
    id: string
    first: string
    name: string
    age: integer
    grownUp: boolean  // A grown-up in a household week. They pick no activities
    picture: string  // The family's own picture of the child, an https address, or empty
    week: { id: string, name: string, startsOn: string, endsOn: string } | null
    waitlisted: boolean
    cabin: string
    stage: "none" | "before" | "at" | "after"
    steps: [{ key: "signup" | "health" | "activities" | "photo", title: string, detail: string, done: boolean }]  // `health` says only whether the form is finished, never what is in it
    activityIds: [string]
    activityLimit: integer  // How many this child may pick
    packed: [string]
    pickup: [string]
    photos: "yes" | "no" | "unanswered"
    storeCents: integer
    dailyLimitCents: integer  // 0 means no limit
    purchases: [{ id: string, item: string, cents: integer, when: string }]
    updates: [{ id: string, text: string, when: string }]  // Arrived, went home and other plain updates. Never name a health matter, or the nurse. Reword any camp text that does
    owedCents: integer  // Choices made on the website, such as rides or shirts, can change it
  }]
}
```

### `POST /family/sign-ups`

**signUp**. Sign someone up for a week, or join its waitlist. Camp works out the age on the first day. In a `household` week a grown-up goes first. The app never fills in a name from IMAdventist. Payment, rides, shirts, family rooms and church questions stay on the camp website, and this request never records money as paid.

Input

```
{
  childId: string | null
  first: string
  last: string
  birthDate: string
  village: "female" | "male"
  weekId: string
  rid: string
}
```

Answer

```
{ childId: string, waitlisted: boolean }
```

### `POST /family/children/:childId/activities`

**chooseActivity**. Pick or drop an activity. Grown-ups pick none.

Input

```
{ childId: string, activityId: string, on: boolean }
```

Answer

```
{ ok: true }
```

### `PUT /family/children/:childId/packed`

**setPacked**. The packing checklist.

Input

```
{ childId: string, packed: [string] }
```

Answer

```
{ ok: true }
```

### `PUT /family/children/:childId/pickup`

**setPickup**. Who may take this child home.

Input

```
{ childId: string, people: [string] }
```

Answer

```
{ ok: true }
```

### `PUT /family/children/:childId/photos`

**setPhotos**. The answer to that version of the photo wording in `info`. Answer 409 `CONFLICT` when the wording has changed since. The wording needs a legal check before it is used.

Input

```
{ childId: string, choice: "yes" | "no", version: integer }
```

Answer

```
{ ok: true }
```

### `PUT /family/children/:childId/store-limit`

**setStoreLimit**. Most the child can spend in a day: one of `storeLimits`.

Input

```
{ childId: string, cents: integer }
```

Answer

```
{ ok: true }
```

### `GET /family/photos`

**photos**. Pictures of a parent's own children that every family in the picture has said yes to.

Answer

```
{ photos: [{ id: string, title: string, image: string, children: [string] }] }
```

### `POST /family/photos/:photoId/remove`

**removePhoto**. A family takes down a picture their child is in. It goes for every family at once.

Input

```
{ photoId: string }
```

Answer

```
{ ok: true }
```

### `POST /web-link`

**webLink**. A short-lived link that works once and opens the camp website signed in. The health form is filled in and signed there, never in the app.

Input

```
{
  to: string  // A named destination: health:<childId>, pay:<childId>, store:<childId>, apply:<weekId>, home
}
```

Answer

```
{ url: string, expiresAt: string }
```

### `GET /threads`

**threads** (never saved on the device). Messages between a family and camp. Staff get the ones their job answers. Camp does not keep who has read one.

Answer

```
{
  threads: [{
    id: string
    with: string
    to: "office" | "nurse" | "director"  // Who at camp answers it
    about: string
    messages: [{ id: string, mine: boolean, author: string, body: string, when: string }]
  }]
}
```

### `POST /threads`

**message** (never saved on the device when `to` is `nurse`; may be sent late, once per `rid`). Start a thread, or answer one. Staff can start one with a camper's family. In an answer, `to` is the thread's own `to`.

Input

```
{
  threadId: string | null
  childId: string | null  // The camper it is about. Needed to start a thread
  to: "office" | "nurse" | "director"
  body: string
  rid: string
}
```

Answer

```
{ ok: true }
```

### `GET /staff/today`

**today**. The camp day for staff. The app keeps this on the device, so a to-do never names a health matter.

Answer

```
{
  week: string
  day: string
  counts: { coming: integer, here: integer, home: integer }
  plan: [{ id: string, time: string, title: string, now: boolean }]
  todos: [{ id: string, title: string, detail: string, action: string, icon: string, link: string }]
}
```

### `GET /staff/campers`

**campers** (health information). This week's campers, each trimmed to what the staff member's job may see.

Answer

```
{
  campers: [{
    id: string
    name: string
    age: integer
    cabin: string
    status: "coming" | "here" | "home"
    arrived: string | null
    leftWith: string | null
    missing: [{ key: "signature" | "activity" | "photo" | "form", title: string }]  // What check-in still needs. The first three can be answered at the desk, in `filledIn`. `form` is an unfinished health form: the family finishes it on the website, and check-in waits
    medicines: { toCount: integer, toReturn: integer } | null  // How many are waiting, never which. Null for a job that may not see it
    pickup: [string] | null  // Null for a job that may not see it
    care: { allergies: string, food: string, limits: string | null } | null  // Null for a job that may not see it. The kitchen gets allergies and food, and no limits. An empty answer means it was not answered
  }]
}
```

### `GET /staff/campers/:camperId/medicines`

**arrival** (health information). Medicines to count in or hand back. Nurse and camp director only.

Input

```
{ camperId: string }
```

Answer

```
{
  medicines: [{
    id: string
    name: string
    dose: string
    time: string
    counted: boolean
    brought: integer
    returned: boolean
  }]
  countsSaved: integer  // How many times a count was saved for this camper
  times: [string]  // The times a medicine can be given, from camp's list
}
```

### `PUT /staff/campers/:camperId/medicines`

**countMedicines** (health information; may be sent late, once per `rid`). Count every listed medicine, before check-in. 0 means it was not brought. Refused with `CONFLICT` when `seen` is out of date, so a late count cannot undo a newer one.

Input

```
{
  camperId: string
  counts: { [id]: integer }
  seen: integer  // The `countsSaved` on the screen when they counted
  rid: string
  doneAt: string  // When it was done on the device, ISO 8601. It may arrive later. Camp keeps the arrival time today, and whether it also keeps this one is not decided
}
```

Answer

```
{ ok: true }
```

### `POST /staff/campers/:camperId/medicines`

**addMedicine** (health information; may be sent late, once per `rid`). Add a medicine the family brought that is not on the form. Before check-in this changes the form, so the parent signs it again. Nurse and camp director only.

Input

```
{
  camperId: string
  name: string
  dose: string
  time: string  // One of `times`
  brought: integer
  rid: string
  doneAt: string  // When it was done on the device, ISO 8601. It may arrive later. Camp keeps the arrival time today, and whether it also keeps this one is not decided
}
```

Answer

```
{ ok: true }
```

### `POST /staff/campers/:camperId/medicines/returned`

**returnMedicines** (health information; may be sent late, once per `rid`). Medicines handed back to the family, before check-out. Nurse and camp director only.

Input

```
{
  camperId: string
  medicineIds: [string]
  rid: string
  doneAt: string  // When it was done on the device, ISO 8601. It may arrive later. Camp keeps the arrival time today, and whether it also keeps this one is not decided
}
```

Answer

```
{ ok: true }
```

### `POST /staff/campers/:camperId/check-in`

**checkIn** (health information; may be sent late, once per `rid`). Arrival: every missing answer, all four health questions and the parent's typed name under camp's care statement. Refused while any medicine is not counted or the health form is not finished, whoever asks.

Input

```
{
  camperId: string
  filledIn: {
    signature?: string  // The parent's typed name for the health form
    activity?: string
    photo?: { choice: "yes" | "no", version: integer }
  }
  screening: [boolean]
  note: string
  signature: { name: string }
  careVersion: integer  // The version of `wording.care` the parent read. Camp keeps it with the name
  rid: string
  doneAt: string  // When it was done on the device, ISO 8601. It may arrive later. Camp keeps the arrival time today, and whether it also keeps this one is not decided
}
```

Answer

```
{ ok: true }
```

### `POST /staff/campers/:camperId/check-out`

**checkOut** (health information; may be sent late, once per `rid`). Going home. Refused when the person is not on the pickup list or a medicine has not been returned.

Input

```
{
  camperId: string
  who: string
  idChecked: true
  signature: { name: string }
  rid: string
  doneAt: string  // When it was done on the device, ISO 8601. It may arrive later. Camp keeps the arrival time today, and whether it also keeps this one is not decided
}
```

Answer

```
{ ok: true }
```

### `POST /staff/campers/:camperId/undo`

**undoArrival**. Undo a check-in or a check-out. Refused with `CONFLICT` when that was not the last step.

Input

```
{ camperId: string, step: "checkIn" | "checkOut" }
```

Answer

```
{ ok: true }
```

### `GET /staff/medicines`

**round** (health information). Medicines by time for one day, for campers who are checked in. Nurse and camp director only.

Answer

```
{
  day: string
  doses: [{
    id: string
    camperId: string
    camper: string
    cabin: string
    medicine: string
    dose: string
    time: string
    asNeeded: boolean
    givenToday: integer
    allergies: string  // Empty means it was not answered
    status: "due" | "given" | "refused" | "missed"  // An as-needed medicine stays `due`
    when: string  // When the last dose that still counts was given, refused or missed. Never the time of an undo
  }]
}
```

### `POST /staff/medicines/:doseId`

**recordDose** (health information; may be sent late, once per `rid`). Record one dose. The camper must be checked in, and `given` is refused until the medicine is counted. A dose already recorded that day is refused, and so is an as-needed one when `seen` is out of date, so two tablets cannot give it twice.

Input

```
{
  doseId: string
  day: string  // The day the dose was for, from `round`
  seen: integer  // The `givenToday` on the screen when it was tapped
  status: "given" | "refused" | "missed" | "due"  // `due` undoes the last entry. The one before it counts again, with its own time
  rid: string
  doneAt: string  // When it was done on the device, ISO 8601. It may arrive later. Camp keeps the arrival time today, and whether it also keeps this one is not decided
}
```

Answer

```
{ ok: true }
```

### `GET /staff/care`

**care** (health information). Health changes from families and the nurse log. Nurse and camp director only.

Answer

```
{
  uncounted: [{ camperId: string, camper: string, cabin: string }]  // Medicines nobody has counted yet. Check-in waits for these
  notBrought: [{ camperId: string, camper: string, medicine: string }]
  changes: [{ id: string, camper: string, text: string, when: string }]
  visits: [{
    id: string
    camper: string
    text: string
    care: string
    when: string
    by: string
    familyTold: boolean
  }]
  careGiven: [string]  // The choices for care given in the nurse log
}
```

### `GET /staff/campers/:camperId/health`

**form** (health information). The whole health form, with every answer. Nurse and camp director only. Camp records who opened it and when.

Input

```
{ camperId: string }
```

Answer

```
{
  camper: string
  form: {
    allergies: string
    food: string
    limits: string
    medicines: [{
      id: string
      name: string
      dose: string
      time: string
      reason: string
      how: string  // How it is taken
      started: string
    }]
    sections: [{ title: string, answers: [{ question: string, answer: string }] }]  // Every other answer on the form, in camp's order: health history, parents and backup contacts, insurance, immunizations and agreements. Leave none out
  }  // An empty answer means it was not answered, never "none"
  signed: string | null
  corrections: [{ id: string, by: string, when: string }]
}
```

### `PUT /staff/campers/:camperId/health`

**correctForm** (health information). Correct these three answers, sent together. Camp keeps who and when, and asks the family to check. Nurse and camp director only.

Input

```
{ camperId: string, allergies: string, food: string, limits: string }
```

Answer

```
{ ok: true }
```

### `POST /staff/visits`

**addVisit** (health information; may be sent late, once per `rid`). Add to the nurse log. Refused once the camper has gone home.

Input

```
{
  camperId: string
  text: string
  care: string  // One of `careGiven`
  familyTold: boolean  // The family has already been told. This sends them nothing
  rid: string
  doneAt: string  // When it was done on the device, ISO 8601. It may arrive later. Camp keeps the arrival time today, and whether it also keeps this one is not decided
}
```

Answer

```
{ ok: true }
```

### `POST /staff/changes/:changeId/read`

**readChange** (health information). Mark a family's health change as read.

Input

```
{ changeId: string }
```

Answer

```
{ ok: true }
```

### `POST /staff/incidents`

**incident** (health information; may be sent late, once per `rid`). Any staff member can send one. The camp director gets a notice and an alert that say a report is ready, with no name and no details, and reads it with `incidents`.

Input

```
{
  kind: "injury" | "illness" | "behavior" | "safety"
  camperId: string | null  // Null for a staff member or visitor
  what: string
  done: string
  rid: string
  doneAt: string  // When it was done on the device, ISO 8601. It may arrive later. Camp keeps the arrival time today, and whether it also keeps this one is not decided
}
```

Answer

```
{ ok: true }
```

### `GET /staff/incidents`

**incidents** (health information). This week's incident reports, newest first. The camp director gets every one. Anyone else gets only the ones they sent.

Answer

```
{
  reports: [{
    id: string
    kind: "injury" | "illness" | "behavior" | "safety"
    about: string  // The camper's short name. Empty for a staff member or visitor
    what: string
    done: string
    by: string
    when: string
    read: boolean  // The camp director has read it
  }]
}
```

### `POST /staff/incidents/:reportId/read`

**readIncident** (health information). Mark a report as read. When none is left unread, the director's notices about reports are marked read too. Camp director only.

Input

```
{ reportId: string }
```

Answer

```
{ ok: true }
```

### `POST /staff/behavior-notes`

**behaviorNote** (health information; may be sent late, once per `rid`). Counselors, the nurse and the camp director. Write only: the app never shows these again. The camp director and nurse read them in the camp system.

Input

```
{
  camperId: string
  text: string
  rid: string
  doneAt: string  // When it was done on the device, ISO 8601. It may arrive later. Camp keeps the arrival time today, and whether it also keeps this one is not decided
}
```

Answer

```
{ ok: true }
```
