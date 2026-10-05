# PlantDex handoff

## Goal

Establish a native visual development loop before any new product work: visible iOS or Android app, Metro/Fast Refresh, real Mapbox native view, foreground location.

## Current app state

- Native project: `apps/mobile` (Expo dev client + React Native), with `@rnmapbox/maps` retained.
- iOS pods installed; open `apps/mobile/ios/PlantDex.xcworkspace` in Xcode.
- Metro listens on port `8081`.
- `.env` needs a real public `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN=pk...` to show the real Mapbox map. Do not commit a token.
- Native foreground location code and `expo-location` plugin are present. User must grant the OS location prompt; do not auto-accept it.

## iOS blocker

- Simulator booted: `Avi's Phone` (iOS 18.5).
- Installed compiler: Xcode 26.3 / iOS SDK 26.2.
- Current ExpoModulesJSI version fails against Xcode 26.3 Swift 6.2 ownership/concurrency diagnostics.
- Several experiments were restored; no tracked PlantDex sources were intentionally changed for the workaround.
- Best resolution: install/select Xcode 16.3 or 16.4, then run the workspace above targeting the booted simulator.

## Android status

- Android SDK, ADB, and emulator exist. AVD: `Medium_Phone_API_36.1`; it was booted as `emulator-5554`.
- JDK 17 installed through Homebrew: `/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home`.
- First native Gradle build began but exited before generating an APK. Re-run for the definitive error:

```sh
cd /Users/avinautiya/Desktop/Rising/PlantDex/apps/mobile/android
JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home \
PATH=/opt/homebrew/opt/openjdk@17/bin:$PATH \
./gradlew app:assembleDebug -x lint -x test --stacktrace
```

If successful, install/launch with:

```sh
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell monkey -p <application-id> 1
```

Then run `npx expo start --dev-client --port 8081` from `apps/mobile` if Metro is not already running.

## Verification checklist

1. App visibly launches in a native simulator/emulator.
2. Add real public Mapbox token locally and reload; map is actual native Mapbox, not Expo Go/web.
3. User approves foreground location; use the simulator/emulator location controls to verify camera follows updates.
4. Edit/save a TSX file and verify Fast Refresh.

## Important

- Do not remove Mapbox or replace the native build with Expo Go/web.
- Do not begin Phase 2 or new H3/exploration work until the loop above is confirmed.
