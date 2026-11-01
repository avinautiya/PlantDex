# PlantDex: native development and release

Use `/Users/avinautiya/Developer/PlantDexApp/apps/mobile` on this Mac. Keep native builds outside iCloud-managed Desktop/Documents folders: Finder metadata on generated Expo frameworks caused a real code-signing failure there.

## Run on an iPhone or Simulator

For the installed, self-contained game (no browser, development link, or Metro):

```sh
cd /Users/avinautiya/Developer/PlantDexApp/apps/mobile
npm run ios:standalone
```

This uses Release configuration and embeds the game JavaScript, sprites, and fonts in the app. Native cold launches go directly to Story; location is requested only after choosing Field. Existing progress loads before the starter screen can appear.

```sh
cd /Users/avinautiya/Developer/PlantDexApp/apps/mobile
npm ci
npx expo prebuild --platform ios
open ios/PlantDex.xcworkspace
```

Open the **workspace**, choose the **PlantDex** scheme and an iPhone/Simulator, then Run. The `withStandaloneIos` config plugin makes Xcode's Run action use Release by default, so the installed app works by tapping its icon. For a physical phone select your Apple team in Signing & Capabilities.

For developer Fast Refresh instead, use `npm run ios` (Debug) and Metro. Debug intentionally requests its JavaScript from the development server; that development workflow is separate from the self-contained installed game above.

`npm ci` runs the committed `patch-package` fix for H3 4.5.0. Its optional UTF-16 decoder initialization otherwise crashes React Native's UTF-8-only `TextDecoder` before the first screen appears. Both standard and browser-mapped distributions are patched and tested. Keep this patch until an upstream version fixes the issue. Browser page metadata in `/play` renders only on web, avoiding an unrelated native Handoff origin alert.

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

Verified in this update: CocoaPods install; standalone iOS arm64 Simulator Release build with Xcode 26.3 (`BUILD SUCCEEDED`); iOS and Android JavaScript exports; TypeScript, lint, and 86 tests. The native Simulator app bundle is in `/private/tmp/plantdex-release-derived/Build/Products/Release-iphonesimulator/PlantDex.app` on this Mac (temporary build output). The final JS-only startup fixes were exported with Expo `export:embed` and compiled into this app with Hermes; they do not alter the native binary dependencies.

The installed Release app passed a real XCTest UI test on **Avi's Phone / iOS 18.5**, with Metro stopped. The test taps the Home Screen PlantDex icon, verifies zero WebViews, chooses a starter, completes the prologue, checks all four touch movement controls and the objective-distance change after one tile, opens Trails and Journal, and terminates/reopens the app to verify saved progress and companion retention. No development URL, injected save, or permission override is used. Test source and repeatable instructions are in `apps/mobile/native-tests/`. Results: `/private/tmp/plantdex-ui-smoke-results-fixed.xcresult`; log: `/private/tmp/plantdex-ui-smoke-fixed.log` (`TEST EXECUTE SUCCEEDED`, zero failures).

Android native setup installed NDK 27.1.12297006 and linked Expo modules, but the full Gradle build was stopped during first-build dependency work to preserve memory/disk for iOS. No APK/AAB is verified yet. Android log: `/private/tmp/plantdex-android.log`. iOS successful build log: `/private/tmp/plantdex-release-xcode.log`.

```sh
npm run typecheck
npm run lint
npm test
npx expo export --platform ios --platform android
```

Before release, test physical-device touch/hold controls, pause/resume, cold save loading, camera/location permission denial, native Mapbox, and moving a browser backup into the native app via Profile > Restore. A successful JavaScript bundle does not prove a signed native archive or store approval.
