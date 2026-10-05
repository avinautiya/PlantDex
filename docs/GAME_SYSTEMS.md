# Game systems: quests, territory, leaderboard

## Keeping quests fresh without touching code

Quests come from **three layers**, so nobody has to edit the app to keep them updating:

1. **Auto-generated daily and weekly quests** (`features/quests/generate.ts`). Built from the calendar and the species data using a date-seeded shuffle. Same date gives the same quests on every phone, so the community shares one board. Daily quests include a "hunt" for a plant that is *in season this month* (read from each species' season months), plus counts, native/invasive stewardship and a map marker. Weekly quests are 3 picked from a pool of 6. **This needs zero maintenance and works offline.**
2. **Remote events feed** (`features/quests/remote.ts`). A static JSON file the app downloads on launch, every 10 minutes, and when it returns to the foreground. Use it for seasonal or one-off events ("Bluebonnet Season", "Invader Week"). **Editing the JSON updates every phone, no app release.** It is validated on arrival (`parseFeed`): bad entries are skipped, unknown species ids are dropped, rewards are capped, events outside their dates are hidden, and a failed download keeps the last good copy.
3. **Rule engine** (`features/quests/engine.ts`). Quests are plain data (`rule: { type, ... }`). Progress is computed from the sighting log, so there are no counters to keep in sync.

### Feed format

```json
{ "version": 1, "events": [ {
  "id": "fall-color-2026", "title": "Fall Color Watch", "desc": "Log two plants that show off in autumn.",
  "hint": "optional clue", "reward": 120,
  "startsAt": "2026-10-01T00:00:00", "endsAt": "2026-11-15T00:00:00",
  "rule": { "type": "log_species", "speciesIds": ["tallow", "beautyberry"], "count": 2 } } ] }
```

Rule types: `log_any`, `log_status` (native/introduced/invasive), `log_rarity` (min 1-3), `log_species` (ids), `log_family`, `log_form`, `log_in_season`, `log_new_species`, `log_new_cells`, `log_distinct_species`, `log_distinct_families`, `log_in_target` (ring + slot on the map), `claim_cells`. Each takes a `count`. Only a genuinely new *mechanic* needs an app update.

### Hosting the feed

Set `EXPO_PUBLIC_QUESTS_URL` to any static HTTPS URL (GitHub Pages, Cloudflare Pages, S3, Supabase storage). The sample feed is `apps/mobile/public/quests/events.json` and is served by the web dev server at `/quests/events.json`. A private GitHub repo's raw URL will **not** work from a phone, so use Pages or another public static host.

## Territory and leaderboard

- Logging a plant adds influence to the player's H3 cell. Points = 10 x rarity, +5 native, +10 invasive (stewardship bonus), +15 first sighting of a species (`game/scoring.ts`).
- A cell is **held** at 30 influence by whoever leads. It is **contested** when the player is in the top two and within 15. Fog is personal: a cell stays unresolved until the player has influence in it (`game/territory.ts`).
- The map's cell states come from this model. Quests can mark a target cell on the map.
- Leaderboard: rolling 7 days, points from sightings plus claimed quest rewards.

## Simulated vs real

- **Rivals are simulated** (`game/rivals.ts`): they hold cells around the player and act every 18 s while the app is open. Real multiplayer needs a backend (accounts, anti-cheat, server-side scoring).
- **Demo scan** logs a random plant into the selected map cell. In the real game the cell is the player's GPS cell and the plant comes from identification.
- **Nothing is saved**: closing the app resets progress.
- A cheating player could fake logs, so a real leaderboard needs server verification (photo + location + identification checks).

## Tests

`npm test` runs the pure logic (scoring, territory, leaderboard, quest rules, generator, feed validation) with Node's built-in runner.

## Logging and community science (SCAN tab)

**How a user logs a plant** (`features/scan/ScanScreen.tsx`)

1. **Pick the plant.** Search by name, filter by plant type or "in season", then compare the field marks under the pick ("does it match?"). Not sure what it is? Filtering by type and reading the marks is the identification key.
2. **How sure?** Sure / probably / not sure. "Not sure" is encouraged: it routes the sighting to reviewers instead of polluting the record.
3. **Details for science:** wild vs planted, life stage (budding, flowering, fruiting, leafy, fall colour, dormant: this is *phenology* data), abundance, an optional note, and an optional photo (+5 points as evidence).
4. **Submit.** Stored as an H3 cell, **never exact GPS**. Starts in `IN REVIEW` (or `NEEDS ID`).

**Journal.** Every observation with its review status. Disputed ones show the reviewers' suggestion with ACCEPT / KEEP MINE. `EXPORT CSV` writes a Darwin-Core-flavoured file (`game/export.ts`).

**Verify ("spot the mistake").** Others' observations name a species, with the observer's field notes. The player checks the notes against that species' field marks and votes agree / disagree / not sure. Right calls score 8, wrong 2, "not sure" 1 with no penalty. This builds an accuracy score, teaches identification, and is the seed of real peer review (`game/verify.ts`).

**Safety and ethics.** A Field Code (look, don't pick; public land only; never eat wild plants; hazards; honesty) is one tap away on Scan and in Profile (`scan/FieldCode.tsx`).

**Privacy.** Only an H3 res-10 cell (about 150 m) is stored. Exports are blurred to a res-8 cell (about 0.9 km) by default and the player can switch that off.

**Badges and streaks** (`game/badges.ts`) are derived from the observation log: First Sprout, Ten Species, Native Defender, Invader Hunter, Cartographer, Photographer, Sharp Eyes (reviews), Three-Day Streak, Landholder.

**Top-right trophy button** opens Ranks (leaderboard, community goal, territory, activity) from any screen. The guide picker moved from the old SKINS tab into Profile.

### What is real and what is simulated

| Real | Simulated |
| --- | --- |
| Logging flow, points, territory model, quest engine, badges, streaks, CSV export (all unit tested) | Community reviewers (confirm / dispute after 20-40 s) |
| Photo attach on web (image stays on the device) | Other players, their observations in Verify, the leaderboard, the community goal total |
| Privacy blurring in exports | Identification: the player picks the species; there is no image model |

### To make it truly community science

1. Backend with accounts, observation storage, and real review (a species needs N independent agreements to become "research grade").
2. Photo upload with a hosted store, and EXIF/GPS stripping before upload.
3. Image identification as a *suggestion*, never as the final answer.
4. Submission of confirmed, blurred records to iNaturalist/GBIF through their official APIs (needs developer registration).
5. Moderation and minor-safety review (reports, blocking, no free-form chat to start).
6. Photo capture on native: add `expo-image-picker` in the next dev-client build (`features/scan/photo.ts` is the swap point).

## Adventure mode: THE LAST SEED (offline story RPG)

Toggle FIELD / ADVENTURE on the Map tab. A story-driven top-down adventure: D-pad or arrow keys / WASD to walk, A or Enter to talk. Fully offline, saved on the device. Code: `features/rpg/`.

**Story (original, fiction only).** Seedhaven's Seed Vault holds every native seed and opens only with four Guardian Seeds, scattered when the Blight (invasive plants, many sold as ornamentals) spread. You are an apprentice seed-keeper with a rival-turned-ally, Juniper.

| Chapter | Place | Beats |
| --- | --- | --- |
| Prologue | Seedhaven, Elder's Hall | Pick a companion; Elder Moss and Pip explain the vault, Blight and plant abilities |
| 1 Blue Horizon | Blackland Prairie | Boulders and vines, Sol's lost pouch (side quest), Johnsongrass King, Bluebonnet seed, first spar with Juniper |
| 2 Whispering Timbers | Cross Timbers, Hollow Oak cave | Boulder and vine puzzles, Warden Birch, a crate tag clue, Privet Thicket, Redbud seed |
| 3 Creek Bottom | Creek | Lily-bed crossing, Reed's quest, a harder Juniper spar, Tallow Tyrant, Bur Oak seed |
| 4 Brickfield | Town, Everbloom Nursery | Clear Blight for Clerk Dot's key, confront Mayor Bright (a choice), Everbloom Prime, Live Oak seed |
| 5 The Seed Vault | Under Seedhaven | Seed ceremony, puzzle rooms needing ROOT, LEAF and BLOOM, place four seeds, three-stage Blight Heart, epilogue |

**Systems**
- **Scripts** (`script.ts`, `story.ts`): scenes are data (say, choice, battle with win/lose branches, give, quest, warp, title card, shop, flags, conditions). Add story without touching engine code.
- **Obstacles:** vines need a LEAF plant, boulders ROOT, lily beds BLOOM. Gifts guarantee you own all three types.
- **Chests, locked doors and gates:** gated by flags and items. Habitats unlock in order.
- **Quests and objectives:** a quest log in the menu; the HUD shows the current main objective.
- **Items and economy:** dew (earned in battle), seed packs (heal half; also earned by logging real plants), nectar (heals fully), key items. Shop at Dewey's stall.
- **Battles:** types ROOT beats LEAF beats BLOOM beats ROOT, strong and coverage moves, Mend, Guard, Seed, Nectar, Switch, Run (wild only). Friendly spars with rangers. Bosses have bigger health pools and some fight in stages. Losing never costs progress.
- **Natives are befriended** (pick the right habitat from a clue); **only invasive species are enemies**.

**Real-world tie-ins:** plants you meet show as SKETCH in the dex until logged outdoors; wins feed the "Indoor explorer" quests; real logs give seed packs. Adventure never counts as real data, territory or leaderboard score.

**Quality checks:** `npm test` includes a headless full playthrough that completes the story from the first scene to the epilogue, plus checks that every flag, item, quest, species, warp and map reference is valid, and that every map is fully reachable.

**Save:** `plantdex.rpg.v2` (localStorage on web, AsyncStorage on native; AsyncStorage needs a dev-client rebuild, until then native falls back to memory). Loaded data is sanitised.

**Not yet built:** sound and music, animated NPCs, battle animations, original character art (NPCs reuse the six guide sprites), more habitats, a second save slot. Dialogue and balance are a first draft.

## Anti-cheat (client side)

Raises the cost of cheating, cannot stop it. Real protection needs a server.

- With live GPS, logs only count in your real cell. Demo (web / no GPS) can pick a cell.
- At least 20 s between logs, 12 per hour, and a repeat of the same plant in the same cell within 6 h scores nothing.
- Half the points and cell influence arrive up front; the other half when reviewers confirm.
- Server work still needed: photo + EXIF/location checks, device attestation, real peer review, anomaly detection.

## Adventure: world clarity (stage 3)

- Visible spawns: each habitat shows wild plants with rings. Green = native (befriend via habitat kit). Red = Blight (battle). They refresh every 5 minutes. Surprise tall-grass encounters are now rare (about 1 in 20 steps).
- Pickups: dew, seed packs, nectar and one journal page per habitat lie on the ground. Walk over to collect. Collected ones persist in `opened` as `pk:<id>`.
- Journal pages 1 to 4 unlock the Elder's confession (twist) and a bonus Redbud.
- PLANTS menu tab (Herbarium) lists every native and Blight per habitat, and marks which plants count for the Wildflower quest (`form === 'wildflower'`).
- Objective arrow: `objective.ts` routes the main goal through exits (BFS). HUD shows direction and distance; a gold marker shows in-world.
- Facing label ("A: Befriend X", "Clear vines", "needs a LEAF plant") removes guesswork.
- Side quests: Wildflower count (with live progress) and Milkweed for monarchs.

## Adventure: Chapter 1 "Blue Horizon" structure

Seedhaven gate rival ambush (Bram) -> prairie with ledges, line-of-sight rangers, roaming Blight and events -> Everbloom checkpoint fence (two crew) -> Everbloom Barn (split hall, two crew, Foreman Thorn, feed valve) -> 4 Blight cleared -> Johnsongrass King -> Juniper spar -> Bluebonnet seed. Side: Sol's pouch, Wildflower count, Herbarium (8 kinds), Milkweed for monarchs, journal page 1.
