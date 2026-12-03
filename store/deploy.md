# Deploying a new version

Every release is a new store build: the app has no over-the-air updates.

## 1. Check

```sh
npm run typecheck && npx expo lint && npm test
```

## 2. Bump the version

```sh
npm run version:bump            # 1.0.1 → 1.0.2 (or: -- minor / -- major)
```

Each upload needs a higher version: the build number is derived from it. Commit the bump.

## 3. Build (iOS)

```sh
npx eas-cli@latest build -p ios --profile production
```

Runs in the cloud (~15 min); follow it on expo.dev. Nothing to install locally.

## 4. Send it to App Store Connect

```sh
npx eas-cli@latest submit -p ios --latest
```

About 10 minutes later the build shows up in TestFlight. Install it on the iPhone and check it opens.

## 5. Release

In [App Store Connect](https://appstoreconnect.apple.com) → the app:

First release only: fill in the listing, privacy and age rating from `store/app-store.md` and add the screenshots, then skip to step 3.

1. **+ Version** (top of the left column) with the new number, e.g. 1.0.2.
2. **What's New in This Version**: a line or two, in English and French.
3. **Build**: pick the one just uploaded.
4. **Add for Review**, then **Submit for Review**.

Review usually takes a day or two. The listing text lives in `store/app-store.md`, the screenshots in `store/screenshots/`. They only need updating when the app's look changes.

## Screenshots (when needed)

```sh
npx expo run:ios --configuration Release --device 62E100FB-3EAE-46C8-804D-8709B376E2CE
SIM=62E100FB-3EAE-46C8-804D-8709B376E2CE ./scripts/screenshots/take.sh
```

The first command needs Xcode closed. The second asks you to tap **Open** in the simulator, then press Enter, for each link.

Apple Watch (416×496, from the 46 mm watch simulator paired with the iPhone one, both with the app installed):

```sh
./scripts/screenshots/take-watch.sh
```

It pauses once per language for you to scroll the watch down to "All done", then press Enter.

## Android (APK on GitHub Releases)

After the version bump is committed and pushed:

```sh
git tag v1.0.2 && git push origin v1.0.2      # the tag must match package.json
```

GitHub Actions (`.github/workflows/release.yml`) checks, builds and signs the APK, then publishes it as a release named `habits.apk` (about 20 minutes). Then copy the version, size and SHA-256 from the release notes into `src/data/release.ts` in habits-landing.

The signing key must never change: phones refuse an update signed with another key. It's EAS's key, stored in the repo's secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`). Keep an offline copy.

Quick test build without a release: `npx eas-cli@latest build -p android --profile preview`.
