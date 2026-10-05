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

## Adventure mode (offline RPG)

Toggle FIELD / ADVENTURE on the Map tab. A top-down adventure in **Greenwood**: walk with the D-pad (or arrow keys / WASD on web), talk with A (or Enter). Fully offline and saved on the device. Code: `features/rpg/`.

**Story and goal.** Invasive "Blight" plants are choking Greenwood. Restore four habitats (Blackland Prairie, Cross Timbers, Creek Bottom, Town and Garden). Each has a Blight Lord; beating it restores the habitat and **saves its guardian species** (fiction, not conservation claims). Save all four to finish. Habitats unlock in order.

**Loop**
- Wander tall grass for wild encounters. **Natives are befriended, never fought**: pick the right habitat (sunny/dry, sunny/moist, shady/moist, wet bank) using its field-guide clue. A wrong guess and it wilts away. Right, and it joins your team.
- **Invasive species are the enemy** ("Blight"). Clear 4 in a region to challenge its Blight Lord.
- Friendly spars with ranger NPCs give XP.
- Battles are turn-based: types ROOT beats LEAF beats BLOOM beats ROOT (from plant form), a strong move and a coverage move, Mend (3), Guard, Seed packs, Switch, Run (wild only). Plants level up. Fainting never loses anything: you wake at the greenhouse.
- Real tie-in: logging a plant outdoors gives a **seed pack** (heals 50% in battle). Plants you meet appear as **SKETCH** in the dex until logged outdoors. Win/befriend counts feed the "Indoor explorer" quests.

**Design rules**
- Adventure never counts as real data, territory, or leaderboard score.
- Only invasive species are enemies, so the game never teaches players to harm natives.
- Habitat "kits" and typings are game simplifications of the field-guide data; verify before publishing.

**Save.** `plantdex.rpg.v1` via `lib/storage.ts` (localStorage on web, AsyncStorage on native). AsyncStorage is a native module: until the dev client is rebuilt, native falls back to memory. Loaded data is sanitised (`sanitizeRpg`).

**Not yet built:** sound, animated NPCs, more habitats and species, battle animations, a story intro cutscene, a second save slot, original NPC art (NPCs reuse the six avatar sheets).

## Anti-cheat (client side)

Raises the cost of cheating, cannot stop it. Real protection needs a server.

- With live GPS, logs only count in your real cell. Demo (web / no GPS) can pick a cell.
- At least 20 s between logs, 12 per hour, and a repeat of the same plant in the same cell within 6 h scores nothing.
- Half the points and cell influence arrive up front; the other half when reviewers confirm.
- Server work still needed: photo + EXIF/location checks, device attestation, real peer review, anomaly detection.
