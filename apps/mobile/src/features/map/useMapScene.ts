import { useMemo } from 'react';
import { useGame } from '../game/GameProvider';
import { buildGeometry, decorateCells, questPoints } from './hexGrid';

/** Live map data: static geometry for the player's cell, restyled by territory and quest state. */
export function useMapScene() {
  const game = useGame();
  const geometry = useMemo(() => buildGeometry(game.originId), [game.originId]);
  const cells = useMemo(() => decorateCells(geometry, game.territory, game.questCells), [geometry, game.territory, game.questCells]);
  const quests = useMemo(() => questPoints(game.questCells), [game.questCells]);
  const selected = useMemo(() => cells.features.find((f) => f.properties.id === game.selectedCellId)?.properties ?? cells.features[0].properties, [cells, game.selectedCellId]);
  return { grid: { cells, quests, discoveries: geometry.discoveries }, selectedId: game.selectedCellId, selected, select: game.selectCell };
}
