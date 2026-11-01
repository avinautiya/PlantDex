# PlantDex: native development and release

Use `/Users/avinautiya/Developer/PlantDexApp/apps/mobile` on this Mac. Keep native builds outside iCloud-managed Desktop/Documents folders: Finder metadata on generated Expo frameworks caused a real code-signing failure there.

## Run on an iPhone or Simulator

```sh
cd /Users/avinautiya/Developer/PlantDexApp/apps/mobile
npm ci
npx expo prebuild --platform ios
open ios/PlantDex.xcworkspace
```

Open the **workspace**, choose the **PlantDex** scheme and an iPhone/Simulator, then Run. For a physical phone select your Apple team in Signing & Capabilities. Start Metro with `npm start -- --dev-client` when using Xcode directly. `npm run ios` builds and starts the local development flow too.

Set `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` to a real public `pk.` token in your local environment before starting Metro or a production build. The web preview uses OpenFreeMap; native uses Mapbox. The offline Adventure does not need map data.

Generated `ios/` and `android/` folders are intentionally ignored. Commit native configuration in `app.json` and config plugins; regenerate the projects from it. Do not copy the older Swift-only project from the previous Desktop checkout.

## Prepare App Store / TestFlight

`eas.json` now has development, simulator, preview, and production build profiles. Production increments build numbers and produces an Android App Bundle for Google Play.

```sh
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform ios --profile production
```

The account owner must supply their Expo project association, Apple Developer team, signing credentials, and App Store Connect app. Keep `com.plantdex.mobile` only if it is the identifier registered in their account. Configure the public Mapbox token for the production build environment as well.

After testing on a real iPhone, the account owner can submit the signed build with `npx eas-cli@latest submit --platform ios --profile production`. No app has been submitted or published by this work. Store listing, privacy disclosures/URL, age rating, screenshots, and review information still need to be completed and verified against the final app's behavior. Current rivals and community review simulations must be represented honestly.

## Android

```sh
cd /Users/avinautiya/Developer/PlantDexApp/apps/mobile
npm run android
# Later, a signed Play Store build:
npx eas-cli@latest build --platform android --profile production
```

This Mac uses JDK 17 at `/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home` and Android SDK at `/Users/avinautiya/Library/Android/sdk`. Native dependencies need NDK 27.1.12297006. Keep several GB free for first builds.

## Verification

Verified in this update: CocoaPods install; iOS arm64 Simulator build with Xcode 26.3 (`BUILD SUCCEEDED`); iOS and Android JavaScript exports; TypeScript, lint, and 80 tests; phone-sized visual review of the opening, movement, menus, and battle. The native Simulator app bundle is in `/private/tmp/plantdex-local-derived/Build/Products/Debug-iphonesimulator/PlantDex.app` on this Mac (temporary build output).

Android native setup installed NDK 27.1.12297006 and linked Expo modules, but the full Gradle build was stopped during first-build dependency work to preserve memory/disk for iOS. No APK/AAB is verified yet. Android log: `/private/tmp/plantdex-android.log`. iOS successful build log: `/private/tmp/plantdex-verify-xcode.log`.

```sh
npm run typecheck
npm run lint
npm test
npx expo export --platform ios --platform android
```

Before release, test physical-device touch/hold controls, pause/resume, cold save loading, camera/location permission denial, native Mapbox, and moving a browser backup into the native app via Profile > Restore. A successful JavaScript bundle does not prove a signed native archive or store approval.
