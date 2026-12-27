# IMAdventist app

One iPhone, iPad and Android app for the Iowa-Missouri Conference of Seventh-day Adventists: events, clubs, community groups
and Camp Heritage.

**It runs in practice mode.** Everyone in it is made up and nothing leaves the device. It is not in the app stores and is not
connected to a real system yet.

## What works in practice mode

| For | What they can do |
| --- | --- |
| Everyone | Find events, register, show a pass, join the event's community and group chats, report or hide people, larger words, dark colors, delete their account |
| Parents | See progress, open permission slips and the camp health form on the website to sign them, sign up for camp, pickup list, packing, store limit, photos, messages with camp |
| Club directors | Attendance, sign-ups, who still needs a slip, and one tap to the website for bigger jobs |
| Leaders over many clubs | An area coordinator sees the clubs in their ministry. A clubs administrator sees every club. A youth admin does too, after starting a two-hour view that is kept on record. Reports past due first, then each club's members, view only, and check-in for their own events |
| Someone with a club job and a camp job | One home page for both, and a Clubs / Camp switch that changes the menu |
| Teens | Their own classes, progress and supervised groups. No event community |
| Teachers | Class lists and marks |
| Conference staff | Event check-in by scan or name, reported messages, group requests |
| Camp staff | Medicine counts, check-in and going home with a typed name, medicines, nurse log, health forms, incidents, behavior notes, campers. Each job sees only what it needs |

**Sizes.** The layout follows the window: buttons along the bottom on a phone, down the side on a phone turned sideways, an
unfolded phone or a small tablet, and a full side menu with lists beside details on a large tablet. Split screen works too.

**No signal.** Check-ins, medicines, messages and attendance wait on the device and send in order, once each.

## Run it

    npm install
    npm start            # open it in Expo Go on a phone, or press w for a browser

| Command | What it does |
| --- | --- |
| `npm run check` | Types, lint and tests |
| `npm run build:web && npm run walk` | Uses the app in a browser at eight sizes. Needs Playwright with Chromium |
| `npm run mock` | Serves the practice data over HTTP, to test the live client |
| `npm run contract` | Rewrites `docs/API-CONTRACT.md` |

GitHub runs the first two on every pull request. If the browser walk fails, its pictures are kept with the run for 7 days.

## Put it on phones for testing

[Try it on a phone or tablet](docs/TRY-ON-A-DEVICE.md) has the steps. Expo Go is free and works today. On an iPhone or iPad it
must be signed in to the same Expo account as the computer. An installed iPhone app needs the conference's paid Apple account.

`org.imsda.imadventist` in `app.json` is the app's permanent name in both stores. It is confirmed, and it
can't be changed after the first store upload.

## Read next

- [What the app asks each system for](docs/API-CONTRACT.md)
- [Sign-in, with every option open](docs/SIGN-IN.md)
- [Connecting to the real systems](docs/CONNECTING.md)
- [Who gets an alert, and when](docs/ALERTS.md)
- [Before the app stores](docs/BEFORE-RELEASE.md)
- Requests to paste to the other projects: [IMAdventist](docs/requests/imadventist.md), [camp](docs/requests/camp.md)
