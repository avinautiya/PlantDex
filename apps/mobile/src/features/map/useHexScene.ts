import { cellToLatLng, latLngToCell } from 'h3-js';
import { useMemo, useState } from 'react';
import { H3_RES, buildHexGrid } from './hexGrid';

/** Grid is re-centred only when the player crosses into a new H3 cell, not on every GPS tick. */
export function useHexScene(coordinate: [number, number]) {
  const originId = latLngToCell(coordinate[1], coordinate[0], H3_RES);
  const grid = useMemo(() => {
    const [lat, lng] = cellToLatLng(originId);
    return buildHexGrid(lng, lat);
  }, [originId]);
  const [picked, setPicked] = useState<string | null>(null);
  const byId = useMemo(() => new Map(grid.cells.features.map((f) => [f.properties.id, f.properties])), [grid]);
  const selectedId = picked && byId.has(picked) ? picked : grid.defaultSelectedId;
  return { grid, selectedId, selected: byId.get(selectedId)!, select: setPicked };
}
