import { cellToBoundary, cellToLatLng, gridDisk, gridDistance, latLngToCell } from 'h3-js';
import type { Feature, FeatureCollection, Point, Polygon } from 'geojson';
import type { HexCellProperties } from '../../types/world';

/** H3 resolution 10: ~76 m edge (~150 m across), matching the original mock ids. Changing this invalidates stored exploration later; see docs/PIXEL_MAP_DIRECTION.md. */
export const H3_RES = 10;
export const GRID_RADIUS = 12;

export type Discovery = { rarity: 'common' | 'rare' | 'legendary'; hint: 0 | 1 };
export type HexGrid = {
  originId: string;
  defaultSelectedId: string;
  cells: FeatureCollection<Polygon, HexCellProperties>;
  quests: FeatureCollection<Point>;
  discoveries: FeatureCollection<Point, Discovery>;
};

function hash(s: string, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/**
 * Real H3 cells around the player with MOCK exploration state (deterministic per cell id).
 * Ring 1 carries one cell of each prototype state; farther rings are mostly unresolved.
 */
export function buildHexGrid(lng: number, lat: number): HexGrid {
  const origin = latLngToCell(lat, lng, H3_RES);
  const ids = gridDisk(origin, GRID_RADIUS);
  const ring = (d: number) => ids.filter((id) => gridDistance(origin, id) === d).sort();
  const ring1 = ring(1);
  const ring1States: HexCellProperties['state'][] = ['self', 'contested', 'other', 'explored', 'unexplored', 'unexplored'];
  const questId = ring(3)[2] ?? ring(3)[0];

  const features: Feature<Polygon, HexCellProperties>[] = [];
  const quests: Feature<Point>[] = [];
  const discoveries: Feature<Point, Discovery>[] = [];

  ids.forEach((id) => {
    const d = gridDistance(origin, id);
    let state: HexCellProperties['state'];
    if (d === 0) state = 'explored';
    else if (d === 1) state = ring1States[ring1.indexOf(id)] ?? 'unexplored';
    else if (id === questId) state = 'quest';
    else state = hash(id) < (d <= 3 ? 0.32 : 0.1) ? 'explored' : 'unexplored';
    const fog: 0 | 1 = state === 'unexplored' || state === 'quest' ? 1 : 0;
    const boundary = cellToBoundary(id, true); // [lng, lat] pairs
    features.push({
      type: 'Feature',
      properties: { id, state, fog, current: d === 0 ? 1 : 0, biodiversity: Math.round(10 + hash(id, 1) * 85), discoveries: fog ? 0 : Math.floor(hash(id, 2) * 6) },
      geometry: { type: 'Polygon', coordinates: [[...boundary, boundary[0]]] },
    });
    const [clat, clng] = cellToLatLng(id);
    if (state === 'quest') quests.push({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [clng, clat] } });
    // a couple of mock discoveries per resolved cell, plus faint hints inside fog
    const n = fog ? (hash(id, 3) < 0.18 ? 1 : 0) : (d === 0 ? 2 : hash(id, 4) < 0.7 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const dx = (hash(id, 10 + i) - 0.5) * 0.0012, dy = (hash(id, 20 + i) - 0.5) * 0.0009;
      const r = hash(id, 30 + i);
      discoveries.push({ type: 'Feature', properties: { rarity: r > 0.9 ? 'legendary' : r > 0.62 ? 'rare' : 'common', hint: fog }, geometry: { type: 'Point', coordinates: [clng + dx, clat + dy] } });
    }
  });

  const defaultSelectedId = features.find((f) => f.properties.state === 'explored' && f.properties.current === 0 && gridDistance(origin, f.properties.id) === 1)?.properties.id ?? origin;
  return {
    originId: origin, defaultSelectedId,
    cells: { type: 'FeatureCollection', features },
    quests: { type: 'FeatureCollection', features: quests },
    discoveries: { type: 'FeatureCollection', features: discoveries },
  };
}
