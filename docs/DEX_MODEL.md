# PlantDex model (prototype)

Working model of the dex: catalogue, logged/unlogged state, sightings, detail cards. No backend, no persistence yet (state resets on reload).

| Piece | File |
| --- | --- |
| Species catalogue (24 North Texas plants) | `apps/mobile/src/features/dex/species.ts` |
| Pixel sprites (procedural, 12x12 + auto outline) | `.../dex/sprites.ts`, `PlantSprite.tsx` |
| State: logged entries, sightings, demo scan | `.../dex/DexProvider.tsx` |
| UI: grid, filters, detail card | `.../dex/DexScreen.tsx` |

## How it works

- Every species has `no`, names, family, `status` (native / introduced / invasive), `rarity` (1 to 3), habitat, peak-season months, a field note, an optional `hazard`, and a sprite recipe (`kind` + palette).
- `entries` maps species id to `{ count, firstAt }`. Absent = unlogged: the card is a silhouette, the name is hidden, and the detail card only shows habitat, season and rarity as clues.
- `logSighting(id)` adds a sighting and returns whether it was the first one. `SCAN (DEMO)` picks a random species (80% unlogged) and calls it. **A real scan result would call the same `logSighting`.**
- The app opens with 5 species pre-logged so the grid shows a mix.

## Not real yet

- **Data is unverified.** Statuses, facts and rarity were written from general knowledge. Check them against a source of record (BONAP, USDA PLANTS, Lady Bird Johnson Wildflower Center) before publishing.
- Rarity is a prototype judgement, not measured frequency.
- No scanning, no location link, no persistence, no iNaturalist submission.

## Next steps

1. Persist entries (AsyncStorage needs a native rebuild; decide with the dev-client build).
2. Replace the demo scan with a real identification step feeding `logSighting` with a location and photo.
3. Tie entries to H3 cells so logging clears fog.
4. Verify the catalogue against sources and make it region-aware.
