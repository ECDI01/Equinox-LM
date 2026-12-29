# Equinox LM

A phone light meter that suggests aperture, shutter speed and ISO for a DSLR, with 50 photography lessons.

## Download

Go to [Releases](../../releases/latest) and look under **Assets**.

- **Android:** `Equinox-LM-…-Android.apk` installs on Android 10 or later, including the Oppo A6.
- **iPhone:** `Equinox-LM-…-iPhone-unsigned.ipa` must be signed with an Apple developer account before an iPhone will open it.

The two are built separately, so the Android file appears without waiting for the iPhone one.

## How it is made

| Folder | What it holds |
|---|---|
| `web/` | The screens, lessons and exposure maths, shared by both apps and stored inside them. They work offline. |
| `android/` | The Android app, in Kotlin: live camera metering, light sensor, taking photos, sharing. |
| `ios/` | The iPhone app, in Swift: live camera metering, taking photos, sharing. |
| `tests/` | Browser tests for the shared screens. Serve `web/` on port 8123, then run each file with Python and Playwright. |

## Releasing a new version

Change the number in `VERSION` and push to `main`. GitHub builds both apps and adds them to a release with that number. Pushing without changing the number replaces the files in the current release.

## Before the app stores

- **Google Play:** `android/sideload.keystore` is only for test installs. Create a private signing key for Play and keep it out of this repository. Phones with a test build must remove it before installing the Play version.
- **App Store:** join the Apple Developer Program, then sign the app in `ios/` with your team.
