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
  is, so write it in plain language. Codes the app acts on: `SIGN_IN_REQUIRED` (401), `STEP_UP_REQUIRED` (403),
  `AGREEMENT_REQUIRED` and `CONDUCT_REQUIRED` (409), `USE_WEBSITE` (409).
- **Sent late.** An input with a `rid` may arrive long after it was made, or twice. Do each `rid` once for each person and
  give the same kind of answer again.
- **Second step.** Anything marked health information or second step needs a recent second step. Without one, answer
  `STEP_UP_REQUIRED`.
- **Changes.** Adding a field is safe. Removing or renaming one needs a new version, because old apps stay on phones.
- **Health information never moves from one system to the other.** The app never copies it across.

## IMAdventist: events, clubs and community

### `GET /me`

**me**. The signed-in person and what they do here. Roles decide which buttons show; the system still checks every request.

Answer

```
{
  id: string
  name: string
  about: string
  email: string
  phone: string
  roles: ["director" | "parent" | "teen" | "teacher" | "music" | "staff" | "areaCoordinator" | "youthAdmin" | "clubsAdmin"]
  roleText: string
  history: [{ id: string, title: string, when: string }]
}
```

### `PUT /me`

**saveMe**. Edit the short profile.

Input

```
{ about: string, phone: string }
```

Answer

```
{ ok: true }
```

### `DELETE /me`

**deleteAccount**. Starts account deletion from inside the app. Both app stores require this.

Answer

```
{ ok: true, doneBy: string }
```

### `GET /home`

**home**. What needs this person, most urgent first. Leave out anything about clubs a leader looks after: the app adds that itself from `areaClubs`, after the second step.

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
    image: string  // An https address, or the name of a picture that ships in the app
    summary: string
    priceText: string
    registration: "open" | "soon" | "closed" | "full"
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
  image: string  // An https address, or the name of a picture that ships in the app
  summary: string
  priceText: string
  registration: "open" | "soon" | "closed" | "full"
  communityOpen: boolean
  myRegistrationId: string | null
  lodging: [{ id: string, label: string, left: integer | null }]
  schedule: [{ id: string, day: string, time: string, title: string, place: string }]
  pages: [{ id: string, title: string, body: string }]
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
    place: string
    label: string
    status: "submitted" | "confirmed" | "waitlisted" | "cancelled"
    people: [{
      id: string
      name: string
      pass: string  // What the pass QR code holds
      checkedInAt: string | null
    }]
    lodging: string
    totalCents: integer
    paidCents: integer
  }]
}
```

### `POST /events/:eventId/registrations`

**register**. A simple sign-up. When an event needs its full form, answer 409 USE_WEBSITE and the app opens the website form signed in.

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
  place: string
  label: string
  status: "submitted" | "confirmed" | "waitlisted" | "cancelled"
  people: [{
    id: string
    name: string
    pass: string  // What the pass QR code holds
    checkedInAt: string | null
  }]
  lodging: string
  totalCents: integer
  paidCents: integer
}
```

### `POST /web-link`

**webLink**. A short-lived link that works once and opens the website already signed in. Two-step sign-in still applies there.

Input

```
{
  to: string  // A named destination, never a raw address: pay:<registrationId>, register:<eventId>, club:roster, club:reports, club:forms, club:money, music, records, area:records, area:club:<clubId>, youth. The system picks the page that fits the person's role
}
```

Answer

```
{ url: string, expiresAt: string }
```

### `GET /community`

**feed**. Posts from the communities this person belongs to, newest first, pinned on top. Posts by blocked people are left out.

Input

```
{ eventId?: string, topic?: "GENERAL" | "QUESTIONS" | "RIDES" | "PRAYER" }
```

Answer

```
{
  posts: [{
    id: string
    author: { id: string, name: string }
    isOwn: boolean
    body: string
    createdAt: string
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
      author: { id: string, name: string }
      isOwn: boolean
      body: string
      createdAt: string
    }]
  }]
  spaces: [{ eventId: string, name: string, closesAt: string, conduct: string, accepted: boolean }]
}
```

### `POST /community/:eventId/conduct`

**acceptConduct**. Accept the community rules once before posting.

Input

```
{ eventId: string }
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

### `POST /community/posts/:postId/amen`

**amen**. Say or take back Amen.

Input

```
{ postId: string, on: boolean }
```

Answer

```
{ ok: true }
```

### `DELETE /community/posts/:postId`

**deletePost**. Delete my own post or reply.

Input

```
{ postId: string }
```

Answer

```
{ ok: true }
```

### `POST /community/posts/:postId/report`

**reportPost**. Send a post to the people who review reports.

Input

```
{ postId: string, reason: "CONDUCT" | "HARASSMENT" | "PRIVACY" | "SPAM" | "OTHER", detail: string }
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
  }]
  open: [{ id: string, name: string, description: string, requested: boolean }]
  agreement: { version: integer, body: string, accepted: boolean }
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
    author: { id: string, name: string }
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
    author: { id: string, name: string }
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
{ people: [{ id: string, name: string }] }
```

### `POST /blocks`

**block**. Hide a person's posts and messages from me. Both app stores require this for posts by users.

Input

```
{ personId: string, on: boolean }
```

Answer

```
{ ok: true }
```

### `GET /notices`

**notices**. The bell list.

Answer

```
{ notices: [{ id: string, text: string, at: string, read: boolean, link: string }] }
```

### `POST /notices/read`

**readNotices**. Mark all read.

Answer

```
{ ok: true }
```

### `PUT /devices`

**saveDevice**. The phone's Apple or Google alert address. An alert says only that something is new, never the words or a name.

Input

```
{ platform: "ios" | "android", token: string, on: boolean }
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
    kind: "pathfinder" | "adventurer"
    members: [{ id: string, name: string, level: string, present: boolean, slip: boolean }]
    signups: [{ id: string, child: string, level: string, by: string, relation: string }]
    record: { month: string, status: "not started" | "started" | "sent" | "reviewed" }
    packet: { eventId: string, eventName: string, ready: integer, total: integer } | null
  }]
}
```

### `PUT /clubs/:clubId/attendance`

**attendance** (needs the second step; may be sent late, once per `rid`). Who is at today's meeting.

Input

```
{ clubId: string, day: string, present: [string], rid: string }
```

Answer

```
{ ok: true }
```

### `POST /clubs/:clubId/signups/:signupId`

**answerSignup** (needs the second step). Accept or decline a child's sign-up.

Input

```
{ clubId: string, signupId: string, accept: boolean }
```

Answer

```
{ ok: true }
```

### `POST /clubs/:clubId/slip-reminder`

**remindSlips** (needs the second step). Remind the club's own families whose permission slip is missing.

Input

```
{ clubId: string }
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

**startClubView** (needs the second step). Starts the same two-hour, view-only coordinator view as the website, and records who started it and when. Starting again while one is running keeps its end time. Signing out ends it, and so does losing the role.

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
    kind: "pathfinder" | "adventurer"
    members: integer  // Everyone on the roster: young people, adults and staff
    report: "Monthly Record" | "Adventurer report"  // Which monthly report this club sends
    months: [{
      month: string  // YYYY-MM
      status: "not due yet" | "not submitted" | "submitted" | "reviewed"  // A saved draft is `not submitted`. `reviewed` is a staff mark: send it to a clubs administrator only, and `submitted` to everyone else
      pastDue: boolean  // Not submitted, and its due date has passed. A report that came in after its due date is not past due
    }]  // The last few months, newest first
    next: {
      eventId: string
      name: string
      startsAt: string
      status: "not registered" | "submitted" | "confirmed"
      going: integer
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
  kind: "pathfinder" | "adventurer"
  members: integer  // Everyone on the roster: young people, adults and staff
  report: "Monthly Record" | "Adventurer report"  // Which monthly report this club sends
  months: [{
    month: string  // YYYY-MM
    status: "not due yet" | "not submitted" | "submitted" | "reviewed"  // A saved draft is `not submitted`. `reviewed` is a staff mark: send it to a clubs administrator only, and `submitted` to everyone else
    pastDue: boolean  // Not submitted, and its due date has passed. A report that came in after its due date is not past due
  }]  // The last few months, newest first
  next: {
    eventId: string
    name: string
    startsAt: string
    status: "not registered" | "submitted" | "confirmed"
    going: integer
  } | null  // The next published club event, and this club's registration for it
  list: [{
    id: string
    name: string
    as: "youth" | "adult" | "staff"
    level: string  // Class level, or empty
  }]
}
```

### `GET /family`

**family**. A parent's own children: progress, slips and what is next. A teen gets their own record. No health information.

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
    slips: [{ id: string, title: string, due: string, text: string, signedAt: string | null, signedBy: string }]
    next: [{ id: string, title: string, when: string }]
  }]
}
```

### `POST /slips/:slipId/sign`

**signSlip** (may be sent late, once per `rid`). Sign a permission slip.

Input

```
{
  slipId: string
  signature: {
    name: string
    drawing: string  // SVG path data drawn with a finger, or empty when typed only
  }
  rid: string
}
```

Answer

```
{ ok: true }
```

### `GET /classes`

**classes**. A teacher's classes with students, or a teen's own classes with an empty list of students.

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
    students: [{ id: string, name: string, club: string, mark: "none" | "here" | "done" }]
  }]
}
```

### `POST /classes/:classId/marks`

**markStudent** (may be sent late, once per `rid`). Mark a student here or finished.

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

**desk** (needs the second step). The check-in list, for an event in `desks` only. No money and no pass codes: the system reads a scanned pass itself.

Input

```
{ eventId: string }
```

Answer

```
{
  eventName: string
  parties: [{
    id: string
    label: string
    lodging: string
    people: [{ id: string, name: string, checkedInAt: string | null }]
  }]
}
```

### `POST /desk/:eventId/check-ins`

**deskCheckIn** (needs the second step; may be sent late, once per `rid`). Check people in by list or by a scanned pass.

Input

```
{ eventId: string, personIds?: [string], pass?: string, rid: string }
```

Answer

```
{ names: [string], already: boolean }
```

### `POST /desk/:eventId/undo`

**deskUndo** (needs the second step). Undo a check-in.

Input

```
{ eventId: string, personId: string }
```

Answer

```
{ ok: true }
```

### `GET /review`

**review**. Reported posts and messages, and people asking to join a group. Conference staff only.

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
  requests: [{ id: string, name: string, group: string, role: string, screening: "current" | "not current" }]
}
```

### `POST /review/reports/:reportId`

**closeReport**. Keep the post up, or take it down.

Input

```
{ reportId: string, decision: "keep" | "remove" }
```

Answer

```
{ ok: true }
```

### `POST /review/requests/:requestId`

**answerRequest**. Approve or decline. The website keeps the record check; answer 409 USE_WEBSITE when a person must be matched there first.

Input

```
{ requestId: string, approve: boolean }
```

Answer

```
{ ok: true }
```

## Camp Heritage camp system

### `GET /me`

**me**. Whether this person has a camp family account, and their camp job if any.

Answer

```
{
  id: string
  name: string
  family: boolean
  role: "director" | "office" | "nurse" | "counselor" | "kitchen" | "store" | null
}
```

### `GET /info`

**info** (no sign-in needed). Public camp information.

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
    seatsLeft: integer
    open: boolean
    text: string
  }]
  activities: [{ id: string, name: string, rule: string, minAge: integer, seatsLeft: integer }]
  packing: [string]
  day: [{ time: string, title: string }]
}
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
    week: { id: string, name: string, startsOn: string, endsOn: string } | null
    waitlisted: boolean
    cabin: string
    stage: "none" | "before" | "at" | "after"
    steps: [{ key: "signup" | "health" | "activities" | "photo", title: string, detail: string, done: boolean }]
    activityIds: [string]
    packed: [string]
    pickup: [string]
    photos: "yes" | "no" | "unanswered"
    storeCents: integer
    dailyLimitCents: integer  // 0 means no limit
    purchases: [{ id: string, item: string, cents: integer, when: string }]
    updates: [{ id: string, text: string, when: string }]  // Arrived, went home and other plain updates. Never health details.
    owedCents: integer
  }]
}
```

### `POST /family/sign-ups`

**signUp**. Sign a child up for a week, or join its waitlist. Payment happens on the camp website.

Input

```
{
  childId: string | null
  first: string
  last: string
  age: integer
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

**chooseActivity**. Pick or drop an activity.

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

**setPhotos**. The photo release. The wording comes from camp after a legal check.

Input

```
{ childId: string, choice: "yes" | "no" }
```

Answer

```
{ ok: true }
```

### `PUT /family/children/:childId/store-limit`

**setStoreLimit**. Most the child can spend in a day.

Input

```
{ childId: string, cents: integer }
```

Answer

```
{ ok: true }
```

### `GET /family/children/:childId/health`

**health** (health information). The camp health form, for the child's own parent.

Input

```
{ childId: string }
```

Answer

```
{
  form: {
    allergies: string
    food: string
    limits: string
    doNotGive: string
    tetanus: string
    insurance: string
    notes: string
    medicines: [{ id: string, name: string, dose: string, time: string }]
  }
  signed: string | null
}
```

### `PUT /family/children/:childId/health`

**saveHealth** (health information). Save and sign the health form. It stays in the camp system.

Input

```
{
  childId: string
  form: {
    allergies: string
    food: string
    limits: string
    doNotGive: string
    tetanus: string
    insurance: string
    notes: string
    medicines: [{ id: string, name: string, dose: string, time: string }]
  }
  signature: {
    name: string
    drawing: string  // SVG path data drawn with a finger, or empty when typed only
  }
}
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

### `POST /web-link`

**webLink**. A short-lived link that works once and opens the camp website signed in.

Input

```
{
  to: string  // A named destination: pay:<childId>, store:<childId>, home
}
```

Answer

```
{ url: string, expiresAt: string }
```

### `GET /threads`

**threads** (never saved on the device). Messages between a family and camp. Staff get the ones their job answers.

Answer

```
{
  threads: [{
    id: string
    with: string
    to: "office" | "nurse"  // Who at camp answers it
    about: string
    unread: boolean
    messages: [{ id: string, mine: boolean, author: string, body: string, when: string }]
  }]
}
```

### `POST /threads`

**message** (never saved on the device when `to` is `nurse`; may be sent late, once per `rid`). Start a thread, or answer one. In an answer, `to` is the thread's own `to`.

Input

```
{
  threadId: string | null
  childId: string | null
  to: "office" | "nurse"
  body: string
  rid: string
}
```

Answer

```
{ ok: true }
```

### `GET /staff/today`

**today**. The camp day for staff.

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
    missing: [string]
    medicines: integer  // How many, never which
    pickup: [string]
    care: { allergies: string, food: string, limits: string } | null  // Null for a role that may not see it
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
  medicines: [{ id: string, name: string, dose: string, time: string, brought: integer, returned: boolean }]
}
```

### `PUT /staff/campers/:camperId/medicines`

**countMedicines** (health information; may be sent late, once per `rid`). Count medicines in after arrival, when the office checked the camper in. 0 means it was not brought.

Input

```
{ camperId: string, counts: { [id]: integer }, rid: string }
```

Answer

```
{ ok: true }
```

### `POST /staff/campers/:camperId/check-in`

**checkIn** (health information; may be sent late, once per `rid`). Arrival: missing answers, medicine counts, screening and the parent's signature.

Input

```
{
  camperId: string
  filledIn: { [id]: string }
  counts: { [id]: integer } | null  // Null when this job may not see medicines; the nurse counts them after
  screening: [boolean]
  note: string
  signature: {
    name: string
    drawing: string  // SVG path data drawn with a finger, or empty when typed only
  }
  rid: string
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
  returned: [string]
  signature: {
    name: string
    drawing: string  // SVG path data drawn with a finger, or empty when typed only
  }
  rid: string
}
```

Answer

```
{ ok: true }
```

### `POST /staff/campers/:camperId/undo`

**undoArrival**. Undo the last check-in or check-out.

Input

```
{ camperId: string }
```

Answer

```
{ ok: true }
```

### `GET /staff/medicines`

**round** (health information). Today's medicines by time. Nurse and camp director only.

Answer

```
{
  doses: [{
    id: string
    camperId: string
    camper: string
    cabin: string
    medicine: string
    dose: string
    time: string
    allergies: string
    status: "due" | "given" | "refused" | "missed"
    when: string
  }]
}
```

### `POST /staff/medicines/:doseId`

**recordDose** (health information; may be sent late, once per `rid`). Record one dose. A dose already recorded today is refused, so two tablets cannot give it twice.

Input

```
{
  doseId: string
  status: "given" | "refused" | "missed" | "due"  // `due` undoes the last entry
  rid: string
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
  uncounted: [{ camperId: string, camper: string, cabin: string }]  // Here, with medicines nobody has counted yet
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
}
```

### `POST /staff/visits`

**addVisit** (health information; may be sent late, once per `rid`). Add to the nurse log.

Input

```
{ camperId: string, text: string, care: string, tellFamily: boolean, rid: string }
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

**incident** (health information; may be sent late, once per `rid`). Any staff member can send one. The camp director reads them.

Input

```
{ who: string, what: string, done: string, rid: string }
```

Answer

```
{ ok: true }
```
