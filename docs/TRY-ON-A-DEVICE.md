# Try the practice app on a phone or tablet

Everything is made up and stays on the device. There are three ways. Start with the first.

## 1. Expo Go: today, no cost

Expo Go is a free app that opens our app from a computer. The computer must stay on.

**Once, on the computer** (Windows, Mac or Linux)

1. Install [Node.js](https://nodejs.org), the version marked LTS, and [Git](https://git-scm.com).
2. Make a free account at [expo.dev](https://expo.dev/signup).
3. Open Command Prompt on Windows, or Terminal on a Mac. Run these one at a time:

       git clone https://github.com/DurantTL/IMAdventist-App.git
       cd IMAdventist-App
       npm install
       npx expo login

**Each time**

1. In that folder, run `npm start`. A square code appears. If Windows asks, allow access on private networks.
2. Put the device on the same Wi-Fi as the computer.
3. Open the app:
   - **iPhone and iPad:** install **Expo Go** from the App Store. Open it, tap the account icon and sign in with the **same
     Expo account** as the computer. Then scan the code with the Camera app.
   - **Android:** install **Expo Go** from Google Play and scan the code from inside it. No sign-in needed.

| If you see | Do this |
| --- | --- |
| "You need to be signed in" on an iPhone or iPad | Use the same account in both places, then stop and restart `npm start` |
| It never connects | Run `npx expo start --tunnel`. Church and guest Wi-Fi often keep devices apart |
| "Project is incompatible" | Update Expo Go. This app needs the one for SDK 58 |

## 2. An installed app: its own icon, no computer needed

The iPhone build adds the app's permanent name, `org.imsda.imadventist`, to the conference's Apple account.

    npx eas-cli@latest init
    npx eas-cli@latest build --profile practice --platform android

Open the link it gives on the Android phone and install. It needs only the free Expo account. Android warns that the app is
not from the store, which is expected.

iPhone and iPad also need the conference's **paid Apple Developer account**. Add each device before the build:

    npx eas-cli@latest device:create
    npx eas-cli@latest build --profile practice --platform ios

A device added later needs a new build. Apple can take one to three days to accept a device on a new account. If the iPhone
asks for Developer Mode, turn it on under Settings, Privacy & Security.

## 3. TestFlight: for a group of iPhone and iPad testers

TestFlight is Apple's app for testing. It needs no cable and no list of devices, and each build works for 90 days. This is
not a release: the public can't see it.

**Once,** in the conference's paid Apple account:

1. Register the app ID `org.imsda.imadventist` under Identifiers, with Push Notifications on.
2. In App Store Connect, add a new iOS app with that ID. The SKU is `imadventist-ios`.

**Each time:**

    npx eas-cli@latest build --profile testflight --platform ios --auto-submit

The `testflight` setting always uses made-up data. Never send one of these builds to Apple as the public release.

Up to 100 people on the conference's App Store Connect team can test right away. Anyone else is an outside tester, and Apple
reviews the first build before they can start.

## What to try on each device

Pick a made-up person under sign-in, then check:

- [ ] Morgan (parent): sign a child up for camp with the keyboard up. Slips and the health form open the website, so here they only say so
- [ ] Kim (camp office): open a camper who has medicines. Check-in waits. Count them as Noel (camp nurse), then check the camper in as Kim
- [ ] Two devices: open the event pass as Dana (club director) on one. On the other, scan it as Taylor (youth staff) at check-in
- [ ] Kim (camp office): open Sky and Rowan, who each miss one answer, and Quinn, whose health form is not finished
- [ ] Noel (camp nurse): open a whole health form and correct it with the keyboard up
- [ ] Noel (camp nurse): record a medicine in airplane mode, then turn the signal back on
- [ ] Me: larger words, dark colors, and turn on phone alerts. Practice mode sends none
- [ ] Turn the device sideways. On the iPad, try split screen
- [ ] VoiceOver on iPhone, or TalkBack on Android: read one screen

Note the device, the screen and what went wrong. Use only made-up names and pictures.
