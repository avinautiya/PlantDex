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
