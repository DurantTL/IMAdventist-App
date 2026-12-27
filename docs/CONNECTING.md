# Connecting the app to the real systems

The app starts in **practice mode**: made-up people and data that stay on the device. Nothing real can be reached until the
settings below are changed.

| Setting | What it does |
| --- | --- |
| `EXPO_PUBLIC_DATA` | `practice` (default) or `live` |
| `EXPO_PUBLIC_EVENTS_URL` | IMAdventist's app address, ending in its version |
| `EXPO_PUBLIC_CAMP_URL` | The camp system's app address |
| `EXPO_PUBLIC_SIGN_IN` | The ways to sign in, in order. See [SIGN-IN.md](SIGN-IN.md) |
| `EXPO_PUBLIC_SIGN_IN_ISSUER`, `EXPO_PUBLIC_SIGN_IN_CLIENT` | The sign-in system's address and the app's public client name |
| `EXPO_PUBLIC_STEP_ACR` | The name the sign-in system gives a finished second step. See [SIGN-IN.md](SIGN-IN.md) |
| `EXPO_PUBLIC_AREAS` | Which parts are open: `events,community,family,club,clubs,classes,camp,campStaff,office`. All by default |
| `EXPO_PUBLIC_PRIVACY_URL`, `EXPO_PUBLIC_TERMS_URL` | Shown under Me. Both stores need them |
| `EXPO_PUBLIC_KEEP_HEALTH_ON_DEVICE` | Leave unset. `approved` lets unsent health work survive closing the app, once a rule for that exists |

Everything here is built into the app and can be read by anyone. **Never put a key, password or partner API key in it.**

## What each project builds

- **IMAdventist and the camp system:** the requests in [API-CONTRACT.md](API-CONTRACT.md), plus `POST /session` in
  [SIGN-IN.md](SIGN-IN.md). A system can start with a few requests, and `EXPO_PUBLIC_AREAS` keeps the rest closed.
  A part that answers `NOT_AVAILABLE` is hidden too, so a system can turn parts on when they are ready.
- **The sign-in system:** the ways to sign in. Who builds it is not decided.

## Trying the live client without the real systems

    npm run mock      # serves the practice data over HTTP on port 4600

The same data and rules, reached the way a phone reaches a real system. `npm test` does this too. The token is a practice person's
name, so never put it on the internet.

## Alerts

The app asks for permission only when a person turns alerts on, and sends the system the phone's own Apple or Google address
(`PUT /devices`). The system sends the alert to Apple or Google itself. An alert says only that something is new.
Each system gets the address and sends its own alerts. The app also says whether it is a `test` or a `store` build, because Apple
uses a different alert service for each.

[Who gets an alert](ALERTS.md) lists what each system sends, to whom, and the page it opens. Practice mode follows the same list
under the bell, and sends nothing to the phone's lock screen.

## What a phone keeps

Saved screens and unsent work are encrypted, with a key in the phone's secure storage. Health information and club rosters are never in
the saved screens. Unsent health work is held in memory only, so the app says to stay open until it sends.
