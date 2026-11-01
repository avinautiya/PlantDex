# PlantDex: full handoff for Codex

Read this file first. It replaces re-exploring the repo.

- Repo: `github.com/avinautiya/PlantDex` (private), branch `main`. Local path `/Users/avinautiya/Desktop/Rising/PlantDex-rn`.
- App: `apps/mobile` (Expo SDK 57, React Native 0.86, expo-router, reanimated 4, react-native-svg, react-native-web).
- Owner: Avi Nautiyal. Goal: a game that shows environmental stewardship to impress top-college admissions AND can gain traction online. Real, original, polished. Owner wants SHORT wording in UI and in replies.

## Hard rules (never break)
- React Native + Expo **dev client** + `@rnmapbox/maps`. Never remove Mapbox, never use Expo Go, never turn it into a website. The web build is only a fast visual preview.
- Light, polished nature-exploration game. **No emojis** (also avoid glyphs iOS renders as emoji, e.g. a play triangle). No generic AI-looking UI. Mobile-first portrait.
- Keep the six avatars (fox, panda, otter, rabbit, tabby, shiba) and the selection behavior (`features/profile/AvatarPicker.tsx`, `features/world/PlayerAvatar.tsx`).
- Before finishing any task run, from `apps/mobile`: `npx tsc --noEmit`, `npx expo lint`, `npm test`. Verify visually. Commit and push to `main`.
- Expo changes every SDK. Before using an Expo/RN API read `apps/mobile/AGENTS.md` and https://docs.expo.dev/llms.txt. Install deps with `npx expo install`.
- End each task with a concise handoff: changed files, verification, blockers, exact next commands.

## Run and dev-loop gotchas
```bash
cd /Users/avinautiya/Desktop/Rising/PlantDex-rn/apps/mobile
npx expo start --web --port 8082     # preview at http://localhost:8082
npm test                              # node built-in runner + scripts/register-ts.mjs (extensionless ESM resolver)
```
- Do NOT set `CI=1` (disables the file watcher, serves stale bundles). Restart Metro after deleting files or adding deps.
- macOS: `sed -i ''` needs the empty arg; chained `sed ... && python` silently skips python when sed fails. Prefer python for edits.
- Run `tsc` only from `apps/mobile` (a stray `npx tsc` elsewhere tries to install a bogus package).
- The Claude desktop browser pane may be hidden (screenshots time out); fall back to JS/DOM checks (`document.body.innerText`).
- Web map uses MapLibre GL v5 from a CDN script tag (npm package is dev-types only) + OpenFreeMap (no token). Native needs `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN`.
- `@react-native-async-storage/async-storage` is native: needs a dev-client rebuild. Web uses localStorage, with memory fallback (`src/lib/storage.ts`).

## Project history (git log, newest first)
- `69c608e` Adventure stage 3: visible spawns, pickups, objective arrow, Herbarium, lore twist, denser maps, clearer quests (THIS session's last commit)
- `5fa5d3b` Deeper combat and 17 more plants (41 species)
- `52adcb3` Rebuild Adventure as story RPG: five chapters, scripts, quests, items, obstacles, interiors, bosses
- `ecd25e7` Replace Adventure with an offline top-down RPG
- `66a6b24` Adventure mode, anti-cheat guards, sketched dex state, trimmed UI copy
- `74365f5` SCAN logging flow, journal, community verify, profile, badges, privacy export, trophy leaderboard button
- `3681fec` Territory battles, leaderboard, self-updating quests, field-guide hints
- `cb46ff6` Working PlantDex: species catalogue, pixel sprites, logging state, DEX screen
- `13cc4a9`, `cd0a1b8`, `1c8e041`, `94404ad` Pixel-solarpunk map prototype, restyled HUD, six pixel avatars, early handoff

## App map (non-Adventure)
- `src/app/` expo-router entry. `features/world/ExplorationScreen.tsx` is the shell: FIELD / ADVENTURE toggle, trophy (leaderboard) button top-right, bottom nav MAP / DEX / SCAN / QUESTS / PROFILE. `MapWorld.tsx` (native Mapbox) and `MapWorld.web.tsx` (MapLibre).
- `features/map/*` pixel-solarpunk style: `pixelStyle.ts`, `palette.ts`, `patterns.ts`, `hexGrid.ts`, `hexLayers.ts`, `useMapScene.ts` (shared layer specs and schema adapters so native and web match; H3 res 10 fog/territory).
- `features/dex/*` species catalogue (`species.ts`, 41 species, native vs invasive), `fieldGuide.ts` (form: wildflower/tree/shrub/grass/cactus/vine, look, marks, lookalike), `sprites.ts`/`PlantSprite.tsx` (pixel sprites from grids; `silhouette` prop for unseen), `DexScreen.tsx`.
- `features/game/*` `GameProvider.tsx` (all state incl. `rpg`, `setRpg`, persistence, anti-cheat, quests, leaderboard), `antiCheat.ts`, `scoring.ts`, `territory.ts`, `rivals.ts` (simulated), `verify.ts` (community verify), `badges.ts`, `export.ts` (privacy export), `messages.ts`. Tests: `game.test.ts`.
- `features/scan/*` SCAN logging (photo capture web-only for now), `features/quests/*` (date-seeded generator + validated remote JSON feed; auto-rotates without code changes; `quests.test.ts`), `features/profile/*`.
- Docs: `docs/GAME_SYSTEMS.md` (now has an "Adventure: world clarity (stage 3)" section), `docs/PIXEL_MAP_DIRECTION.md`, `docs/screenshots/`.

## Adventure mode (`src/features/rpg`), offline story RPG
Pokemon-style: walk a sprite, befriend native plants, battle invasive "Blight", restore 4 habitats and save species, final boss in the vault. Plays fully offline. Save key `plantdex.rpg.v2`.

### Pure, tested logic (no React)
- `types.ts` RpgState (started, party, roster, pos, blight, restored, saved, trainers, seen, seeds, dew, items, flags: `Record<string, true>`, quests, opened, chapter, difficulty, wins, steps, finished, uidSeq), Companion, Fighter, MoveDef, Status.
- `stats.ts` type chart ROOT>LEAF>BLOOM>ROOT (x1.5 / x0.67), HP_PER_LEVEL 7, ATK_PER_LEVEL 3, xpNeeded = level*30, bloom evolution (`bloomLevel`, `isBloomed`), difficulty table, tiers (boss HP x2.6 / ATK x1.4, elite 1.5 / 1.15), `fighterOf`, `foeOf(speciesId, level, tier, uid, difficulty)`.
- `moves.ts` `learnset/movesetOf` (4 moves, unlock levels [1,4,8,14], PP). `battle.ts` `newBattle`, `act`, `foeChoice`, `xpFor`; crits 8%, status wilt/tangle, stat stages, DMG_SCALE 0.42, MEND_FRACTION 0.25.
- `state.ts` `newRpg`, `chooseStarter`, `befriend`, `joinStory`, `giveItem` ('seed' maps to `seeds`), `setFlag`, `openTile`, `spendDew`, `applyBattle` -> Reward (applied immediately when a battle ends), `restoreRegion`, `blackout`, `sanitizeRpg`, `ownedSet`.
- `script.ts` story engine: Cond (flag/not/item/owns/quest/wildflowers/all/any...) and Cmd (say, choice, set, give, take, quest, dew, join, battle, warp, shop, title, restore...). `advance`, `choose`, `afterBattle`, `newRun`.
- `story.ts` PROLOGUE, `SCENES` (NPCs, guides, chests, bosses with win branches, vault pedestals, heart + EPILOGUE), `LORE` (journal pages 1 to 5), `tipLine`.
- `quests.ts` quest defs with objectives + optional `progress(s)` line. Main quest `vault`; side: `flowers` (Wildflower count, live "x/3"), `monarch` (Milkweed for monarchs).
- `befriend.ts` natives are befriended by picking the right habitat "kit" (`KIT_OF`, `rightKit`, `kitOptions`); `encounter.ts` REGIONS (natives, blight, level range, boss, guardian), `BLIGHT_NEEDED` 4, `rollEncounter`, `shouldEncounter`.
- `maps.ts` tile maps and world graph. Legend: `. grass , tall grass = path F flowers E exit # tree ~ water R rock H building S sign D greenhouse door d door X vault door f floor r rug W wall k shelf P pedestal C/c chest closed/open`; solid scenery `B bush L log T fence Z campfire N lamp O fountain Y hay`; obstacles cleared by plant type `v` vines (LEAF), `b` boulder (ROOT), `w` lily bed (BLOOM). Maps: seedhaven (hub), hall, library, prairie, timbers, hollow, creek, town, nursery, vault. Habitats are generated (seeded) at `REGION_W` 26 x `REGION_H` 40, entry `ENTRY_X` 13, then `decorate()` and `placePickups()`. Helpers: `tileAt`, `walkable`, `entityAt`, `exitAt`, `interactAt`, `pickupAt`, `visibleEntities`.
- `spawns.ts` `makeSpawns(map, region, owned, epoch)`: visible wild plants (native/blight) on open ground, deterministic per epoch.
- `objective.ts` `mainTarget`, `nextHop` (BFS over exits), `bearing`, `guide` (arrow + distance to main objective).
- `rng.ts` seeded rng helpers. `items.ts` item names, `SHOP_PRICE`.
- Tests: `rpg.test.ts` (42 tests: battle, balance simulation, story integrity, a full headless playthrough, maps reachability, spawns, pickups, objective, quest progress).

### UI
- `AdventureScreen.tsx` orchestrator (refs-based `api` so a stable D-pad callback calls the latest `move/interact`). Owns: script runner (`pump`), battles, befriending, walking (`move`/`afterStep`), obstacle clearing, `interact`, spawn lifecycle (`spawnCache` ref, 5 min TTL, `loadSpawns` on teleport, `removeSpawn`, `pendingSpawn`), pickup collection (`collect`, stored as `pk:<id>` in `rpg.opened`), toast, focus label, objective arrow in HUD, one-time `tip_rings` Pip tip on first outdoor habitat.
- `WorldView.tsx` camera + sprites; props now include `spawns`, `pickups`, `marker`. Spawn = ring (green #3FD07A native / red #E0533F blight) + `PlantSprite` 32px; gold diamond marker over objective.
- `tiles.tsx` SVG tile renderer, 36px tile = 12 art px x 3px. New symbols bush/log/fire/lamp/fountain/hay, fence tile `T`, `PickupSprite` (dew/seed/nectar/lore grids).
- `Overlays.tsx` BattleView, BefriendView, MenuView (tabs TEAM / PLANTS (Herbarium) / QUESTS / BAG), StarterView, ShopView, TitleCard, DialogueBox, ChoiceBox. `Controls.tsx` DPad, ActionButton, `useKeyboard`.

## Everything changed in the latest session (this chat)
1. **Why**: owner said Adventure felt empty, too easy, unclear what is collectible ("collect wildflowers" but not which), needing more complexity and a real story.
2. **Combat/content** (`5fa5d3b`, earlier in the chat): 41 species, moves/PP, status, crits, bloom evolution, difficulty, boss/elite tiers; tuned by simulation so an under-leveled team no longer beats bosses.
3. **World density** (`maps.ts`): habitats 26x40, more decor (bushes/logs/fences/hay/campfire/lamp/fountain), 3 trainers + wanderers per habitat, hub NPCs, pickups, exits landing coords via `ENTRY_X`/`REGION_H`.
4. **New modules**: `spawns.ts`, `objective.ts`.
5. **Art/UI** (this commit): tile art + `PickupSprite`; spawn rings, pickups, marker in `WorldView`; HUD arrow + legend; facing label ("A: Befriend X", "Clear vines", "needs a LEAF plant"); toast for pickups; Herbarium tab; quest progress line.
6. **Story/quests**: `LORE` pages 1 to 5, Elder Moss confession scene (needs flags `note1..note4` + `vault_open`) that gives Old Redbud (L26), Fern's Milkweed/monarch quest chain, wildflower quest copy now explains Herbarium, new NPC scenes `camper`, `gardener`, `kid`. `QUESTS.flowers.progress` lists wildflowers owned.
7. **Encounter rate**: `shouldEncounter` probability 0.11 -> 0.05 (rings are now the main way to meet plants; tall grass is rare surprises).
8. **Bug fixes**: habitat back-exit was at x=10, must be `ENTRY_X` (map test caught it); `makeSpawns` guards empty candidate list (indoor maps return `[]`); test imports cleaned; test now treats `note\d` flags as pickup-set.
9. **Tests** added: spawns, pickups, objective, quest progress; loosened trainer count to `>= 2`.
10. **Docs**: appended the stage-3 section to `docs/GAME_SYSTEMS.md`.
11. Verified: tsc clean, lint 0 warnings, 42/42 tests. Web page text confirmed HUD shows objective arrow label, legend, TEAM/DEW/SEEDS, controls.

## Latest additions (after the stage-3 commit)
- **Living world** (`spawns.ts` `stepSpawns`, ticked every 700ms in `AdventureScreen.tsx` `tick`): wild plants wander within 4 tiles of home; Blight hunts within 5 tiles and ambushes (battle, 6s cooldown); natives flee within 2. `SpawnView` in `WorldView.tsx` animates them. Test: `living world` in `rpg.test.ts`.
- **Random events** (`runEvent`, every 40 to 80s outdoors): dew shower (temporary `bonus` pickups, not saved), Blight surge (3 extra Blight), rare visitor (gold ring, `Spawn.rare`, level +3, prefers unowned natives).
- **Ambient critters** (`Critter` in `WorldView.tsx`): 9 butterflies per outdoor map, visual only.
- **Rival Bram Gale** (Mayor Bright's nephew): three duels (prairie L8, timbers L13, creek L17) via scenes `rival_prairie|timbers|creek` in `story.ts`, placed by `rival()` in `maps.ts` `decorate()`. Flags `rival1..3`, `rival_turned` (he turns on Everbloom after the creek). Not yet used afterwards: next, have Bram appear in town/nursery and help in the finale when `rival_turned`.
- **Field tweaks**: field avatar shrunk 72px to 54px (`PlayerAvatar.tsx`); default location (web `?lat&lng` fallback and native fallback) is now 4108 Hearthlight Court, Plano TX = lng -96.7736532, lat 33.1029959.
- **Dex PHOTOS** now opens iNaturalist in an in-app browser via `expo-web-browser` (native in-app sheet; on web a popup). New **SUBMIT** button opens the iNaturalist new-observation form (citizen-science hand-off). `expo-web-browser` is a new dep + app.json plugin: native needs a dev-client rebuild.
- **Friend duels** (`rpg/duel.ts`, menu tab DUEL): serverless. Team encoded as `PD1.species:level,...`; a friend pastes it and fights a copy (friendly battle, rewards once per code via `trainerId duel:<code>`). True "meet nearby and duel" like Pokemon Go needs a backend (e.g. Supabase realtime presence by H3 cell) and is NOT built.
- **Citizen science already in**: SCAN logging, Journal, community Verify, anti-cheat, privacy export, Field Code (`features/scan`, `features/game`). Possible next: export observations as iNaturalist-compatible CSV, ask for GPS accuracy/obscured location, "needs ID" queue.
- **Chapter 1 rebuilt Pokemon-style** (mapping: Elder = professor, Pip = home helper, Bram = rival, Everbloom Co. = villain team, Guardian Seeds = badges, Herbarium = dex):
  - Rival ambush at Seedhaven south gate right after the prologue (hub `triggers` at 12,16 and 12,17; scene `bram_gate`; flag `bram_intro`). Bram's prairie duel is now "round two".
  - **Trainer sight** (`maps.ts` `spotter`): unbeaten `kind: 'trainer'` entities in a straight clear line within 4 tiles shout "!" (`alert` in `WorldView`) and start their scene. Beaten = flag `tr:<id>`. First prairie ranger is a gentle 2-plant opener.
  - **Everbloom checkpoint**: fence `T` across the whole prairie at `round(h*0.68)`, crew `prairie-grunt-0/1` (non-friendly, Blight teams, `crew: true` red cap, `visible: not tr:`) on the path. Losing a non-friendly fight blacks out to Seedhaven with a Pip message.
  - **Everbloom Barn** dungeon (`barn()` map, door on the prairie opposite the path at rows 9-11): boulder or vines split, 2 crew, **Foreman Thorn** (L8-10 x3), chest (3 nectar), crates/memo lore ("Shipped from: Seedhaven Vault Stock" foreshadows the Elder twist), valve tile `U` -> flag `pump_off`, quest `checkpoint`.
  - **Johnsongrass King** now refuses to fight until `pump_off` (sprinklers feed it) AND 4 Blight cleared.
  - **Ledges** `J` (prairie, ~7 segments): hop down two tiles, never up; sign at entry.
  - **Herbarium quest** from the Elder in the prologue: befriend 8 kinds (new Cond `{ species: n }`), reward 200 dew + 3 nectar + 5 seeds.
  - Objective arrow walks the chain: checkpoint -> Thorn -> valve -> King.
  - Pacing: Blight hunts within 4 tiles at 50%; 8s grace after any battle; a fled-from Blight returns home.
  - Tests: barn in map list; reachability ignores conditional (`visible`) blockers; full playthrough includes gate, crew, barn, valve; new `chapter 1` test (fence, barn door, ledges, sight). 45 tests.
  - Verified live in the web preview (375x812): gate ambush, rival battle, crew sight + battles, barn layout, vines, Thorn (lost: he is tough), valve scene, ledge art.
  - Known: in the browser's mobile emulation, mouse clicks on the D-pad/RUN sometimes do not register (keyboard and real taps fine); not reproduced on device.
- **Field audit + app-wide readability pass**:
  - Field progress now **persists** (`game/fieldSave.ts`, key `plantdex.field.v1`, validated by `sanitizeField`): sightings, bonuses, claimed quests, territory, rival scores, review votes, privacy, walking. Before this, all field progress reset on every reload.
  - Real field rank (`game/progress.ts` `fieldLevel`): XP = all logs (weighted by verification) + quests + reviews + walks; titles SEEDLING to BOTANIST. Header shows `LV 02 · SEEDLING · 38/140 XP` (was hard-coded LV 07 / 62%).
  - **Field Card** (bottom of the field map) replaces the fake 62% bar: next quest (READY TO CLAIM first, tap -> QUESTS), "In season near you, not found yet" (3 species via `lookForNow`, tap -> DEX), walked today + streak.
  - **Walking counts** on live GPS: `walkStep` speed-filters (max 3 m/s, ignore <2 m jitter); +5 XP per 0.5 km (`addWalk` in GameProvider). The web demo walks in place, so it shows "WALKING COUNTS WITH GPS".
  - Cell readout rewritten in plain words (YOUR BLOCK / RIVAL BLOCK / CONTESTED + what to do).
  - Quests tab: new READY TO CLAIM section on top.
  - **Type scale**: no text under 10px; 8->10, 9->11, 10->12, 11->12, 12->13 across all .tsx; clipped line heights fixed.
  - **Layout bug fixed**: `SafeAreaView` drops custom padding (web and iOS), so every tab ran edge to edge; the 12px gutter now lives on an inner View (`styles.safeOuter` / `styles.safe` in ExplorationScreen).
  - Dex grid: `minWidth: 0` so long names cannot widen cards. Scan picker: 3 columns so names do not break mid-word.
  - Adventure: camera may slide past map edges by the HUD/controls height (`PAD_TOP`/`PAD_BOTTOM` in WorldView) so the player is never hidden; objective line wraps to 2 lines; menu tabs use `Btn tight`; focus/toast label moved above the D-pad.
- **Accessibility pass** (owner: "too small, cluttered, hard for normal people"):
  - FIELD/ADVENTURE is now a full-width two-button switch "REAL WORLD" / "ADVENTURE" with icons (ExplorationScreen `modeRow`).
  - Type: another step up (10->12, 11->13, 12->14) outside DEX/SCAN, which were hand-tuned (body 15, titles 21-22). `PixelChip` is 14px with 8px padding and centred.
  - DEX decluttered: header "6 of 41 found"; 4 filters that fit (ALL, FOUND, TO FIND, IN SEASON); cards = sprite + name + at most one tag (NEW / IN SEASON); entry buttons "I FOUND IT" / CLOSE, then REAL PHOTOS / SHARE TO iNAT.
  - SCAN simplified: tabs LOG / MY LOGS / HELP ID; plant picker defaults to IN SEASON NOW (search looks at all); after picking: match text, "HOW TO BE SURE" expander, HOW SURE (3 buttons), big SUBMIT. Stage/count/note/photo moved into an optional ADD DETAILS panel. Safety rules (Field Code) are a link at the bottom.
  - Adventure: D-pad keys 56px drawn with SVG triangles (arrow characters can render as emoji on iOS), A button 76px; HUD reduced to 3 lines; battle stage 135px, actions GUARD/HEAL/SEED/NECTAR in one row, battle view scrolls if needed.
- **Life and game feel** (owner: "cannot find the objects", "static frame", "not fun"):
  - One shared reanimated clock (`t` in WorldView) drives idle motion: NPC bob + random glance flips (`EntityView`), pickups bob, objective marker bounces.
  - Wandering NPCs (`Entity.wander`, hub villagers + habitat wanderers): AdventureScreen `tick` moves them within range; positions live in `npcRef`/`npcPos` and are merged via `withNpcs` so talking, collisions and sight all use real positions. Reset on map change.
  - Findability: every pickup and unopened chest / feed valve gets a pulsing `Glow` + twinkling `Sparkle`; HUD radar "N ITEMS HERE · NEAREST X STEPS" with an arrow; D-pad 88% opaque.
  - Fireflies (`Firefly`) on every outdoor map; butterflies unchanged.
  - Juice: tall-grass rustle leaves and floating "+20 DEW" pops (`Pop`/`PopView`, `addPop`).
  - Battle: stage zooms in from a white flash; attacker lunges; defender shakes + flashes; floating damage/heal numbers; fainted plant sinks (`StageSprite`, `useHits` in Overlays).
  - Hidden items: press A on bushes, hay bales and logs (`SEARCHABLE`, `searchSpot`): seeded by spot+day (35% dew, 12% seed pack, 5% nectar), once per spot per day (opened key `srch:map:x,y:YYYY-MM-DD`, older days pruned).
- **Findability, story beats, biomes, interiors** (owner: "cannot find stuff on level 1", "make it a story", "biomes should switch", "buildings too bland"):
  - **Town Map** (`rpg/MiniMap.tsx`, HUD MAP button): whole map in flat colours with dots for you, goal, items/chests, Blight, natives, trainers; legend; **chapter checklist** from `objective.ts` `checklist(s)` (Chapter 1 lists fence, Thorn, valve, Blight n/3, thorn wall, King, plus side steps for the pouch and journal page).
  - HUD shows `BLIGHT n/3` in uncleared habitats. Chapter 1 needs 3 Blight (`blightNeeded` in encounter.ts; others stay 4).
  - **Biomes**: per-region palettes + mood (`paletteFor` in tiles.tsx). Unrestored habitat = withered (tan grass, dead patches, dry trees); restored = lush with extra flowers, Blight spawns 0 and natives 12. Each boss win shows a title card ("THE PRAIRIE BLOOMS" etc.).
  - **Chapter 1 story beats** (prairie `decorate`): full-width thorn wall at `THORN_ROW` (4) cut with LEAF; Pip radio when you reach it; Ranger Sol radio past the fence telling which side the barn is on; Juniper meets you past the wall, heals your team and gives a type tip before the King.
  - **Interiors**: new props V window, K table, G planter, Q potted plant. Hall (+Apprentice Sage, Scribe Linden), Library (+Student Ivy, Old Pecan), Nursery (+Nursery Hand Pim), Barn planters. New scenes in story.ts "indoor folk". Small rooms now centre between HUD and controls.
- **Real plant hotspots + wind** (owner: "guide players to places with existing vegetation"):
  - `features/field/nearby.ts`: iNaturalist public API (`/v1/observations`, research grade, `iconic_taxa=Plantae`, `geoprivacy=open`, `taxon_geoprivacy=open`, last 2 years, 3 km). Player position rounded to 2 decimals (~1.1 km) before sending; obscured records dropped. `parseObservations` -> `buildHotspots` (H3 res 9 cells, >= 2 records, ranked by variety) -> `matchSpecies` maps iNat names to PlantDex ids.
  - `features/field/NearbyProvider.tsx` (wraps Screen inside GameProvider): fetch per ~1 km area, 12 h cache in storage (`plantdex.nearby.<lat>,<lng>`), live wind from Open-Meteo every 15 min (`wind.ts`), selected/guided hotspot, arrival within 60 m pays +15 once per hotspot per day via `GameProvider.rewardOnce` (live GPS only; demo just shows a toast).
  - Map: `HOTSPOT_SOURCE` + `hotspotLayers()` (circle halo sized by variety, pin, bloom icon; gold when guided). Tap opens HotspotPanel (species list: PlantDex sprite if matched, else iNat photo thumb; GUIDE ME). Field Card shows nearest/guided hotspot with distance + compass arrow, wind readout, and a windy-day seed hint (`WIND_SEEDERS`).
  - Map camera padding (`MAP_PAD` in hexGrid.ts, native Camera padding + MapLibre setPadding) and `AVATAR_SHIFT` keep the player centred in the visible gap above the Field Card.
  - `components/WindLayer.tsx`: streaks + leaves blowing along the wind; real wind in field mode, per-region wind in Adventure (prairie breezy, timbers sheltered, none indoors, calmer when restored).
  - Tests: `features/field/field.test.ts` (privacy rounding, parsing, hotspot grouping/matching, bearings, wind). 54 tests.
- **Niche plants + rewards** (owner: "species too niche for the dex", "reward system to keep users motivated"):
  - **Field Notebook**: SCAN > "NOT IN THE LIST?" > SEARCH ALL PLANTS (iNaturalist `/v1/taxa/autocomplete?taxon_id=47126`, plants only; `field/taxa.ts`) or I DON'T KNOW IT (mystery plant: description >= 8 chars + optional photo, status NEEDS ID). Points by worldwide rarity (`nichePoints`: <1k records 20, <10k 15, else 10; genus -3; photo +5; mystery 6; same plant same cell same day 2). Anti-spam: 12/day, 15 s gap. Stored in `FieldSave.notebook` (`NicheLog`), counts toward XP, weekly score and territory. Shown in MY LOGS ("FIELD NOTEBOOK") and DEX header count. UI: `scan/NicheForm.tsx`.
  - **Daily chest** (`game/rewards.ts` `CHEST_TRACK`, `chestState`): unlocks once the player did something real today (log, notebook, walk bonus, quest, review); 7-day escalating track, resets after a missed day; loot = XP + Adventure dew/seeds/nectar (granted via `setRpg`).
  - **Level rewards** (`levelLoot`): every field level from 2 pays dew/seeds (nectar every 3rd, double every 5th); claim in Profile.
  - UI: `profile/Rewards.tsx` (top of PROFILE); Field Card shows a gold "DAY n CHEST READY / LEVEL REWARD WAITING" bar that jumps to Profile.
  - Tests: taxa parsing/points, chest track, level loot, save validation. 57 tests.
- **Universal location, API budget, scan evidence** (owner: "nearby only works at Hearthlight", "not crazy API calls", "scan has no validation"):
  - Web now follows the real device location via `navigator.geolocation.watchPosition` (`usePlayerMotion.web.ts`); `?lat&lng` still pins a place; Hearthlight is only the fallback when the browser declines. Native already used GPS.
  - API caution: data per ~2 km tile (`areaOf`, 0.02 deg, requests use the tile centre); cache 24 h for hotspots + species list (`plantdex.nearby3.<tile>`), 30 min for wind (`plantdex.wind.<tile>`); hard daily caps per device via `field/apiBudget.ts` (`LIMITS`: iNat 40, wind 60; serialised ledger in storage); plant search cached per query + 650 ms debounce. Typical use: 2 iNat calls per new 2 km area per day.
  - **Scan evidence** (`game/evidence.ts`): score 0-100 = recorded nearby (iNat species list for the tile, 30; same genus 15; offline 12) + in season (15) + field marks ticked (25) + photo (fresh 30 / old 10). Strong >= 70: confirmed at once, +10 points; fair >= 40: half now, half on review; weak < 40: half points, NEEDS ID. Community review odds scale with evidence (`confirmChance`). Score stored on the sighting (`Sighting.evidence`).
  - SCAN UI: field marks are checkboxes ("TICK WHAT YOU CAN SEE"); new step "PROVE IT" with the meter, each factor and a tip, and TAKE A PHOTO (+30).
  - Photos: native camera via `expo-image-picker` (camera only, never the library, so always fresh; app.json plugin adds the iOS camera prompt; needs a dev-client rebuild). Web file picker marks a photo fresh if modified within 24 h. `pickPhoto()` now returns `{ uri, fresh }`.
  - Known gap: "In season near you" suggestions still come from the North Texas catalogue; elsewhere they should come from the tile's species list.
- **Website version** (owner: "desktop version for my friend, plantdex.com-style home, track visitors, no email login"): see `docs/WEBSITE.md`.
  - Routes: `/` = `features/landing/LandingScreen.tsx` on web (animated pixel scene: clouds, swaying natives, walking avatar, butterflies; PLAY NOW; modes; how it works; science; privacy footer; Enter starts the game); native `/` redirects to `/play`. `/play` = `features/web/DesktopShell.tsx` around `ExplorationScreen`: >= 900 px wide shows a 430 px game frame with a how-to panel and keyboard panel (>= 1180 px), else full screen. Shortcuts in `ExplorationScreen`: 1-5 tabs, T mode, Esc back to map.
  - Build: `npm run build:web` (web.output = single; `scripts/postbuild-web.mjs` adds title/share tags, `404.html`, `_redirects`, `robots.txt`, optional sitemap; `vercel.json` for Vercel). `npm run serve:web` previews dist. `src/lib/webStyle.ts` injects page CSS at runtime. (`+html.tsx` is NOT used in single output.)
  - Visitor counting: `lib/analytics.ts`, GoatCounter (cookieless, free, anonymous), enabled only when `EXPO_PUBLIC_GOATCOUNTER` is set, skipped for Do Not Track; page views from `_layout.tsx`; milestone events `play-start`, `adventure-start`, `first-log`, `notebook-log`, `hotspot-guide`, `backup-*`; optional public counter on the home page.
  - No login: progress is local; Profile > SAVE BACKUP / RESTORE (`lib/backup.ts`, `GameProvider.exportBackup/importBackup`, re-validated by `sanitizeField`/`sanitizeRpg`). Native restore needs a document picker (`scan/openFile.ts` is a stub).
  - Verified: production build served with SPA fallback; deep link `/play` loads; pixel map renders in the frame; analytics script injects; backup file contents; keyboard shortcuts. 63 tests.
- **Responsive web sizing** (owner: "good dimensions for desktop and mobile browsers"):
  - `ExplorationScreen` has three layouts. **Desktop** (`wide` = web, width >= 1000, height >= 480): left column (profile, mode switch, Field Card / Hotspot panel or the active tab, nav, key hints) + a big **stage** on the right (full-size MapWorld with `compact`/zero padding, wind, avatar; or the Adventure at zoom 2 (1.5 on short windows) with no on-screen D-pad unless the device has touch; `AdventureSide` shows the chapter checklist and team). **Tablet / small window**: one column, max 560 px, centred. **Phone**: full screen as before.
  - `WorldView` takes `scale` (transform with `transformOrigin: '0 0'`, camera maths scaled) and `insets` (space HUD/controls cover). `MapWorld` takes `pad` + `compact`. `Scrim` (Overlays.tsx) caps menu/battle width at 620 px on wide stages (`gutter`).
  - `DesktopShell`: wide = edge-to-edge frame; very short windows (height < 480, landscape) show a "turn your phone / make the window taller" message.
  - Mobile browser polish (`lib/webStyle.ts`): `100dvh` (follows Chrome/Safari address bar), safe-area padding, `touch-action: manipulation` (no double-tap zoom), no pull-to-refresh, no text selection while playing (inputs still select), no tap flash. `scripts/postbuild-web.mjs` sets the viewport (`viewport-fit=cover`) and the iOS/Android "add to home screen" meta tags.
- **Hotspots follow the map view** (owner: hotspots vanished when panning away from the start): `NearbyProvider` now keeps data per 2 km tile (`tiles`), the map reports where it is looking (`viewAt` on `moveend` (web, debounced 700 ms, zoom >= 13) / `onMapIdle` (native)), and each new tile costs one budgeted iNat call (cached 24 h; max 24 viewed tiles per session; species list only for the player's own tile). Two real bugs fixed: (1) hotspots were capped to the 12 best across ALL tiles, crowding out new areas; now `buildHotspots(..., 12)` runs per tile and results are merged by H3 id; (2) `MapWorld.web` skipped data updates while `map.isStyleLoaded()` was false, which is true whenever tiles load, i.e. right after panning; now gated on the source existing. Scan evidence still uses only the player's own tile.
  - Copy: de-emphasised "no account" messaging (landing nav, facts, footer, Profile card title is now BACK UP YOUR PROGRESS).
- **Orb reach doubled + in-game guide**:
  - Reach: `SEARCH_KM` 3 -> 6, `AREA_DEG` 0.02 -> 0.04 (~4 km tiles), `MAX_VIEW_TILES` 24 -> 48, per-tile hotspot cap 12 -> 24; cache key bumped to `plantdex.nearby4.<tile>`. Same one-call-per-tile cost. Location sent is now the tile centre (a few km of granularity).
  - Guide (`features/help/HelpMap.tsx`): a pixel-art treasure map with nine tappable landmarks (MAP, ORBS, SCAN, WIND, BLOCKS, DEX, QUESTS, CHEST, STORY), dotted trail, bouncing selected signpost, an info panel with plain-language steps and a button that jumps to that part of the game (`Destination`). Gray/white pixel "?" `HelpButton` sits next to the trophy in `topBar` (all layouts). Opens automatically once on first visit (`plantdex.help.v1` in storage), any time from the ?. Content lives in `SPOTS` (edit text there). Sized to the window height so buttons stay reachable on phones.
- Still stationary: trainers and bosses (by design, so sight lines stay fair). Idea next: wandering NPCs (needs mutable entity positions in `maps.ts` `entityAt`), trainers that walk toward you on sight, day/night, weather.

## Status and honest limits
- The new visuals (rings, pickups, scenery art, marker, HUD crowding) were **not seen in a screenshot**. Verify them first at 375x812.
- Native iOS/Android untested (needs Mapbox token + Xcode + dev-client rebuild).
- Console shows stale `UnableToResolveError` lines from earlier file moves (`features/dex/DexProvider`, `features/adventure/AdventureScreen`, `rpg/story`); they predate a fresh reload and are not current. Confirm with a clean reload.
- Not done: vault journal page 5 pickup (text exists in `LORE[5]`, nothing places it); sound/music; unique NPC sprites (they reuse the six avatars); facts for the 41 species unverified; rivals/community are simulated; native photo capture needs `expo-image-picker`; pickups never respawn (finite dew).

## Suggested next steps (in order)
1. Reload web, open ADVENTURE, take screenshots at 375x812 of: hub, prairie with rings/pickups, Herbarium tab, battle. Fix overlaps (HUD height with 5 lines, focus label position `bottom: 120` vs D-pad, ring size vs 32px sprites).
2. Place the vault page-5 pickup and a short scene for it.
3. Content depth: more side quests and NPC scenes, post-game rematch/endgame loop, more Blight variety per habitat, a daily-ish reason to return (new spawns already refresh every 5 min).
4. Polish: sound/music, NPC sprites, ambient life (birds/butterflies) in `WorldView`.
5. Native pass: Mapbox token, `npx expo run:ios`, rebuild for AsyncStorage, `expo-image-picker` for SCAN photos.
6. Verify species facts against an authoritative source (Texas native plant lists).


---

## Appendix: earlier native-loop handoff (previous OUTPUT.md, kept verbatim)

Note: that work lived in the sibling checkout `/Users/avinautiya/Desktop/Rising/PlantDex` (has `apps/mobile/ios` and `android`). This repo, `PlantDex-rn`, is the one with all later game work.

#### Goal

Establish a native visual development loop before any new product work: visible iOS or Android app, Metro/Fast Refresh, real Mapbox native view, foreground location.

### Current app state

- Native project: `apps/mobile` (Expo dev client + React Native), with `@rnmapbox/maps` retained.
- iOS pods installed; open `apps/mobile/ios/PlantDex.xcworkspace` in Xcode.
- Metro listens on port `8081`.
- `.env` needs a real public `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN=pk...` to show the real Mapbox map. Do not commit a token.
- Native foreground location code and `expo-location` plugin are present. User must grant the OS location prompt; do not auto-accept it.

### iOS blocker

- Simulator booted: `Avi's Phone` (iOS 18.5).
- Installed compiler: Xcode 26.3 / iOS SDK 26.2.
- Current ExpoModulesJSI version fails against Xcode 26.3 Swift 6.2 ownership/concurrency diagnostics.
- Several experiments were restored; no tracked PlantDex sources were intentionally changed for the workaround.
- Best resolution: install/select Xcode 16.3 or 16.4, then run the workspace above targeting the booted simulator.

### Android status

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

### Verification checklist

1. App visibly launches in a native simulator/emulator.
2. Add real public Mapbox token locally and reload; map is actual native Mapbox, not Expo Go/web.
3. User approves foreground location; use the simulator/emulator location controls to verify camera follows updates.
4. Edit/save a TSX file and verify Fast Refresh.

### Important

- Do not remove Mapbox or replace the native build with Expo Go/web.
- Do not begin Phase 2 or new H3/exploration work until the loop above is confirmed.
