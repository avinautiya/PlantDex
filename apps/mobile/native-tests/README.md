# Installed-app native smoke test

This small, separate XCTest UI runner launches the **already installed Release app** by bundle identifier. It does not build PlantDex, clear saves, accept device permissions, use a URL, or contact Metro. Run on a simulator only; normal test actions choose a starter if necessary and advance actual game progress.

The test taps the installed PlantDex home-screen icon, then captures native screenshots and accessibility trees for launch, starter selection, walking controls, Trails, Journal, and a normal terminate/relaunch with the chosen companion retained. It never accepts system permission prompts. A failing assertion preserves the XCTest result bundle for diagnosis.

Prepare the isolated project (requires the installed `xcodeproj` Ruby gem):

```sh
ruby native-tests/generate.rb /private/tmp/plantdex-ui-smoke
```

After PlantDex Release has been installed and Metro has been stopped, build and run only the small test runner. Substitute the chosen booted simulator UUID:

```sh
xcodebuild test \
  -project /private/tmp/plantdex-ui-smoke/PlantDexSmoke.xcodeproj \
  -scheme PlantDexSmoke \
  -destination 'platform=iOS Simulator,id=SIMULATOR_UUID' \
  -derivedDataPath /private/tmp/plantdex-ui-smoke-derived \
  -resultBundlePath /private/tmp/plantdex-ui-smoke-results.xcresult \
  -parallel-testing-enabled NO \
  CODE_SIGNING_ALLOWED=NO
```

Use a new result-bundle path for each run. Test attachments can be reviewed in Xcode by opening the `.xcresult`. They are screenshots from the real native app, not a browser preview. The test does not inject game state; existing saves are kept.
