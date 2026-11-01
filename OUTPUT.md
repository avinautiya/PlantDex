# PlantDex — current handoff

Read this file first. Older session details are archived in `docs/HANDOFF_HISTORY.md`.

## Working checkout

- Private repository: `https://github.com/avinautiya/PlantDex`, branch `main`.
- Canonical Mac checkout: `/Users/avinautiya/Developer/PlantDexApp`.
- App directory: `apps/mobile`. Expo SDK 57, React Native 0.86, Expo Router.
- Open `apps/mobile/ios/PlantDex.xcworkspace` in Xcode. Native folders are generated/ignored.
- Avoid iCloud-managed Desktop/Documents for native builds: Finder metadata caused a real generated-framework CodeSign failure. Use the Developer checkout above.
- Read `apps/mobile/AGENTS.md` before editing. Run typecheck, lint, and tests before pushing.

## Product constraints

- Native iOS/Android app; `@rnmapbox/maps` stays. Web preview/landing site is also supported.
- Pixel art, six selectable animal avatars, concise text, no emoji, mobile portrait layout.
- Offline story RPG plus real-world field exploration. Do not misrepresent simulations as real multiplayer/community activity.

## Latest changes

- Phone Adventure now has a dedicated full play screen with a compact FIELD/back bar, safe-area handling, adaptive 44–48px D-pad cells, measured HUD/camera spacing, and readable wrapping menu tabs.
- Single taps and held movement work; movement stops on release, blur/background, disable, and unmount. Menus and combat are scrollable.
- Avatar and chosen mode persist locally.
- Native cold launch always enters offline Story, restoring saved avatar/progress. Location starts only after manually choosing Field. Web still restores the chosen mode.
- Startup waits for RPG save hydration before offering a starter, preventing existing progress from being overwritten.
- H3 4.5.0 startup is patched for React Native’s UTF-8-only TextDecoder in both normal and browser-mapped distributions. `postinstall` reapplies the versioned patch; regression tests exercise all four entry files.
- `npm run ios:standalone` builds the bundled Release app without Metro. `plugins/withStandaloneIos.cjs` makes the generated Xcode Run action use Release too; `npm run ios` remains the Debug/Fast Refresh workflow.
- New profiles no longer inherit fake confirmed plant sightings or player territory. Legacy sample sightings are removed during save loading; real observations remain.
- Native backup restore uses the system document picker; export shares an actual JSON/CSV file. Browser saves can transfer to the installed phone app through Profile.
- SDK 57 dependency patches aligned; production EAS profiles, build numbers, and Play AAB output configured.

## Story expansion

- Opening shortened to about 15 panels with a recurring three-knock mystery.
- Restarting during the prologue resumes the story safely. Starter supplies are guarded against duplicate grants.
- Four authored side chains: Humming Orchard/bee relocation, Listening Stones/ordered three-stone puzzle, Bottle Landing/letter privacy, Lantern Garden/planting seeds.
- Decisions affect companions, resources, later dialogue, and epilogue callbacks. Two finale approaches; retrying after a loss clears the opposite ending flag.
- Bram helps in the vault if the player earned his change of heart. Mayor cannot repeat a completed boss reward.
- Four voluntary friendly trials, four healing campfires, eleven finite glowing trail caches, connected detours, and signposts.
- 24 permanent trail challenges; claim-once stamps/rewards, five ranks, survey of unique outdoor zones, collection/restoration goals, and trail-kit recipes.
- MENU > TRAILS shows goals/rewards; JOURNAL rereads collected pages. Ready stamps get a HUD button.

## Key files

- `features/world/ExplorationScreen.tsx`: field/adventure shell, mobile full-screen branch, preferences.
- `features/rpg/AdventureScreen.tsx`: script runner, controls, survey integration, rewards/UI orchestration.
- `features/rpg/Controls.tsx`, `WorldView.tsx`, `Overlays.tsx`: input, camera, combat/menus.
- `features/rpg/story.ts`, `quests.ts`: narrative and branch outcomes.
- `features/rpg/maps.ts`, `trailContent.ts`: maps, landmarks, optional trials/camps/caches.
- `features/rpg/fieldbook.ts`, `TrailBook.tsx`: challenge/progression logic and UI.
- Tests: `rpg.test.ts`, `trails.test.ts`, `fieldbook.test.ts`, `story-expansion.test.ts`.
- Existing field systems remain in `features/game`, `field`, `scan`, `dex`, `map`.

## Run / verify

```sh
cd /Users/avinautiya/Developer/PlantDexApp/apps/mobile
npm ci
npm run web -- --port 8085
npm run typecheck
npm run lint
npm test
npx expo export --platform ios --platform android
# Native:
npx expo prebuild --platform ios
open ios/PlantDex.xcworkspace
npm run ios:standalone
# Fast Refresh development instead:
npm run ios
```

Do not use `CI=1` for visual development; it disables live watching. Use the Expo SDK 57 docs before changing Expo APIs.

## Native / release status

- CocoaPods installed successfully in the Developer checkout; workspace opened in Xcode.
- Standalone iOS arm64 Simulator Release build **succeeded** with Xcode 26.3. Build log `/private/tmp/plantdex-release-xcode.log`; bundled app `/private/tmp/plantdex-release-derived/Build/Products/Release-iphonesimulator/PlantDex.app` (temporary output). JS-only startup fixes were re-exported and compiled into that binary with Hermes.
- Native XCTest UI smoke **passed** on Avi's Phone, iOS 18.5, with Metro stopped: actual Home Screen icon tap, native UI with zero WebViews, starter/prologue, all four walking controls, a verified one-tile objective-distance change, Trails/Journal, and companion/progress retention after terminate/relaunch. Runner: `apps/mobile/native-tests`; results `/private/tmp/plantdex-ui-smoke-results-fixed.xcresult`; log `/private/tmp/plantdex-ui-smoke-fixed.log`.
- Both iOS and Android JavaScript bundles compile. Native compilation status is recorded in `docs/NATIVE_RELEASE.md`.
- Typecheck, lint, and all 86 tests pass, including the four native H3 import variants and the generated Xcode Run scheme.
- `.env` currently contains a placeholder public Mapbox token. Supply a real `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` locally and in production build configuration for native field maps. Offline Adventure works independently.
- Android SDK/JDK 17 available; NDK 27.1.12297006 installed during validation. Full APK/AAB validation is not yet complete.
- Owner still needs Apple/Expo project association, signing, real-device QA, store assets/privacy disclosures, and TestFlight review. No store submission made.
- See `docs/NATIVE_RELEASE.md` for commands and release requirements.

## Remaining work

1. Test a signed physical-iPhone build, native field maps with a real token, permissions, and backup transfer before TestFlight; Simulator story gameplay is verified.
2. Playtest the four new side chains for pacing, clarity, and balance with real users.
3. Add sound, more unique NPC art, and richer world reactions if the playtests support them.
4. Review factual plant information and simulation disclosures before store release.
