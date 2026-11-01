import XCTest

/// Runs against the installed standalone app. No Metro URL, launch fixture,
/// permission overrides, app dependency, or progress reset is used.
final class PlantDexSmoke: XCTestCase {
  private let game = XCUIApplication(bundleIdentifier: "com.plantdex.mobile")

  override func setUpWithError() throws {
    continueAfterFailure = false
    executionTimeAllowance = 240
  }

  private func capture(_ name: String) {
    let image = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    image.name = name
    image.lifetime = .keepAlways
    add(image)
    let hierarchy = XCTAttachment(string: game.debugDescription)
    hierarchy.name = "\(name)-accessibility"
    hierarchy.lifetime = .keepAlways
    add(hierarchy)
  }

  private func readyForStory(timeout: TimeInterval = 60) -> Bool {
    let ready = NSPredicate { [self] _, _ in
      game.buttons["Choose Texas Bluebonnet"].exists ||
      game.buttons["Move left"].exists ||
      game.buttons["Continue"].exists ||
      game.buttons["Yes. Where do I start?"].exists
    }
    return XCTWaiter.wait(for: [XCTNSPredicateExpectation(predicate: ready, object: game)], timeout: timeout) == .completed
  }

  private func reachExploration() {
    for _ in 0..<75 {
      let walk = game.buttons["Move left"]
      if walk.exists && walk.isHittable { return }
      let choice = game.buttons["Yes. Where do I start?"]
      if choice.exists && choice.isHittable { choice.tap(); continue }
      let next = game.buttons["Continue"]
      if next.waitForExistence(timeout: 1) && next.isHittable { next.tap(); continue }
      capture("unexpected-story-screen")
      XCTFail("Story did not expose a continuation, the known prologue choice, or walk controls. No permission prompts were accepted.")
      return
    }
    capture("story-prologue-timeout")
    XCTFail("The prologue did not reach playable exploration.")
  }

  private func launchFromHomeScreenIcon() {
    if game.state != .notRunning { game.terminate() }
    XCUIDevice.shared.press(.home)
    let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    XCTAssertTrue(home.wait(for: .runningForeground, timeout: 15))
    for _ in 0..<4 {
      let icon = home.icons["PlantDex"].firstMatch
      if icon.waitForExistence(timeout: 2) && icon.isHittable {
        let image = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        image.name = "00-installed-home-screen-icon"
        image.lifetime = .keepAlways
        add(image)
        icon.tap()
        return
      }
      home.swipeLeft()
    }
    capture("missing-home-screen-icon")
    XCTFail("The installed PlantDex icon was not reachable on the simulator home screen.")
  }

  func testStandaloneLaunchStoryControlsMenusAndSave() {
    launchFromHomeScreenIcon()
    XCTAssertTrue(game.wait(for: .runningForeground, timeout: 30))
    XCTAssertTrue(readyForStory(), "The installed app did not open its native story without a development URL.")
    XCTAssertEqual(game.webViews.count, 0, "Story must be a native screen.")
    capture("01-direct-native-launch")

    let starter = game.buttons["Choose Texas Bluebonnet"]
    let pickedStarter = starter.exists
    if pickedStarter {
      XCTAssertTrue(starter.isHittable)
      starter.tap()
      capture("02-starter-selected")
    }
    reachExploration()
    capture("03-native-exploration")

    for direction in ["left", "right", "up", "down"] {
      let button = game.buttons["Move \(direction)"]
      XCTAssertTrue(button.waitForExistence(timeout: 10))
      XCTAssertTrue(button.isHittable, "\(direction) control is obscured")
    }
    let goal = game.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "Everbloom checkpoint")).firstMatch
    if pickedStarter {
      XCTAssertTrue(goal.waitForExistence(timeout: 10))
      XCTAssertTrue(goal.label.contains("13 steps"), "A fresh prologue should finish at Seedhaven 12,6.")
    }
    game.buttons["Move down"].tap()
    if pickedStarter {
      let moved = NSPredicate { _, _ in goal.exists && goal.label.contains("12 steps") }
      XCTAssertEqual(XCTWaiter.wait(for: [XCTNSPredicateExpectation(predicate: moved, object: game)], timeout: 10), .completed,
        "One downward tap must reduce the objective distance from 13 to 12 steps.")
    }
    capture("04-walk-down-changed-objective")
    // Four one-tile inputs around the fresh spawn never approach the south gate.
    for direction in ["up", "left", "right"] {
      game.buttons["Move \(direction)"].tap()
      capture("04-walk-\(direction)")
    }
    let menu = game.buttons["MENU"]
    XCTAssertTrue(menu.waitForExistence(timeout: 10))
    menu.tap()
    if pickedStarter {
      XCTAssertTrue(game.staticTexts["Texas Bluebonnet"].waitForExistence(timeout: 10))
    }

    let trails = game.buttons["TRAILS"]
    XCTAssertTrue(trails.waitForExistence(timeout: 10))
    trails.tap()
    XCTAssertTrue(game.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "stamps")).firstMatch.waitForExistence(timeout: 10))
    capture("05-native-trails-menu")

    game.buttons["JOURNAL"].tap()
    XCTAssertTrue(game.staticTexts["THE ELDER'S LOST PAGES"].waitForExistence(timeout: 10))
    capture("06-native-story-journal")
    game.buttons["CLOSE"].tap()
    XCTAssertTrue(game.buttons["Move left"].waitForExistence(timeout: 10))

    // Native save is debounced by 500 ms. Allow its actual AsyncStorage write
    // to finish before terminating, without modifying or seeding the save.
    let saveSettled = expectation(description: "Native save debounce settles")
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { saveSettled.fulfill() }
    wait(for: [saveSettled], timeout: 5)

    game.terminate()
    XCTAssertTrue(game.wait(for: .notRunning, timeout: 15))
    game.launch()
    XCTAssertTrue(readyForStory())
    XCTAssertFalse(game.buttons["Choose Texas Bluebonnet"].exists, "Saved progress reset to starter selection after a normal relaunch.")
    reachExploration()
    capture("07-relaunch-with-saved-game")
    if pickedStarter {
      game.buttons["MENU"].tap()
      XCTAssertTrue(game.staticTexts["Texas Bluebonnet"].waitForExistence(timeout: 10), "The chosen companion did not persist.")
      capture("08-saved-companion")
      game.buttons["CLOSE"].tap()
    }
  }
}
