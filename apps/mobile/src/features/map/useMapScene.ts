import { useMemo } from 'react';
import { useGame } from '../game/GameProvider';
import { useNearby } from '../field/NearbyProvider';
import { buildGeometry, decorateCells, questPoints } from './hexGrid';

/** Live map data: static geometry for the player's cell, restyled by territory and quest state. */
export function useMapScene() {
  const game = useGame();
  const geometry = useMemo(() => buildGeometry(game.originId), [game.originId]);
  const cells = useMemo(() => decorateCells(geometry, game.territory, game.questCells), [geometry, game.territory, game.questCells]);
  const quests = useMemo(() => questPoints(game.questCells), [game.questCells]);
  const nearby = useNearby();
  const hotspots = useMemo(() => ({ type: 'FeatureCollection' as const, features: nearby.spots.map((h) => ({ type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: [h.lng, h.lat] }, properties: { id: h.id, kinds: h.species.length, guided: nearby.guided?.id === h.id ? 1 : 0, selected: nearby.selected?.id === h.id ? 1 : 0 } })) }), [nearby.spots, nearby.guided, nearby.selected]);
  const selected = useMemo(() => cells.features.find((f) => f.properties.id === game.selectedCellId)?.properties ?? cells.features[0].properties, [cells, game.selectedCellId]);
  return { grid: { cells, quests, discoveries: geometry.discoveries, hotspots }, selectedId: game.selectedCellId, selected, select: game.selectCell, selectHotspot: nearby.select, viewAt: nearby.viewAt };
}
