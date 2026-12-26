# Sign-in: every option is still open

**Not decided:** which sign-in system to use. The app is built so that choice changes one setting, not the screens.

## The ways it can work

Set `EXPO_PUBLIC_SIGN_IN` to one or more of these, in the order to show them.

| Way | What the person sees | What it needs |
| --- | --- | --- |
| `browser` | A button that opens the sign-in system's own page, then returns to the app | Any system that speaks OpenID Connect. Passwords, passkeys, texted codes and the second step all live on that page |
| `password` | Email and password typed in the app | The requests below |
| `text` | A phone number, then a texted code | The requests below, and text messaging |
| `email` | An email address, then an emailed code | The requests below |
| `practice` | A list of made-up people | Nothing. It is switched off in a live app |

`browser` is the suggested one: new ways to sign in then need no app update, and a passkey belongs to one address.

## After sign-in

1. The app holds a token from the sign-in system, in the phone's secure storage.
2. For each system, the app posts to `<base address>/session` with `Authorization: Bearer <access token>` and
   `{ "idToken": "..." }` (or `null` when there is none).
3. The system checks it with the sign-in system, finds its own account for that person, and answers
   `{ "token": "...", "expiresAt": "2027-01-01T00:00:00Z" }`. That token is the system's own. Its roles stay its own.
4. A system that has no account for the person answers with a plain-language "no". The rest of the app keeps working.

**Browser sign-in** uses the authorization code flow with PKCE, a public client (no secret), and `nonce`. The return address is
`imadventist://signed-in`. The app asks for `openid profile email offline_access`.

**Shared tablets.** The app always asks the sign-in page who it is (`prompt=login`). Signing out revokes the refresh token, clears that
person's saved screens and unsent work, and turns off their alerts on that device.

**The second step.** Club rosters and health screens ask for one that is at most 15 minutes old. With `browser`, the app opens the
page again with `max_age=300` and asks for `acr` `urn:imsda:acr:2step`. It is also forgotten when the app starts, and after two
minutes in the background. The system must check `acr` and `auth_time` itself: the app's own check is only a courtesy.

**How long the second step lasts.** The app asks again after 15 minutes, when it starts, and after two minutes in the
background. When it asks, `max_age` is 300, so the sign-in page wants a sign-in from the last five minutes, not an older one.
The systems should count 15 minutes from `auth_time`. 15 minutes is the length to start with for events
and clubs. Two lengths are still a choice for a person: the event check-in desk, and camp.

**The name of the second step** (`acr`) is a setting, `EXPO_PUBLIC_STEP_ACR`, because each sign-in system uses its own. It is
`urn:imsda:acr:2step` unless changed.

**After the second step** the app drops each system's old token and asks for a new one, so the system can see the step in it.

**Finding the right account.** Match people by an email address the sign-in system has checked. A texted code alone does not
prove an email address, so `text` can only be offered to someone whose account is already matched.

## Requests for sign-in typed into the app

Only for `password`, `text` and `email`. Base address: `<issuer>/app/v1`. A "no" has the same shape as in
[API-CONTRACT.md](API-CONTRACT.md).

| Request | Body | Answer |
| --- | --- | --- |
| `POST /codes` | `{ by: "text" or "email", to }` | `{ challenge, hint }`. Answer the same way whether or not the account exists |
| `POST /sign-in` | `{ by: "password", email, password }` or `{ by, challenge, code }` | `{ personId, name, access, refresh, expiresIn, steppedUp }` |
| `POST /renew` | `{ refresh }` | the same |
| `POST /second-step` | `{ code }`, signed in | the same |
| `POST /sign-out` | `{ refresh }`, signed in | `{ ok: true }` |

## Adding another way

Write one file in `src/sign-in/` that follows `Driver` in `types.ts`, and add it to `driverFor` in `src/data/session.ts`.
