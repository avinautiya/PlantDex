import { cellToBoundary, cellToLatLng, gridDisk, gridDistance } from 'h3-js';
import type { Feature, FeatureCollection, Point, Polygon } from 'geojson';
import type { HexCellProperties } from '../../types/world';
import { rivalName } from '../game/rivals';
import { cellView, type Territory } from '../game/territory';

/** H3 resolution 10: ~76 m edge (~150 m across), matching the original mock ids. See docs/PIXEL_MAP_DIRECTION.md. */
/** The field HUD covers the top and the Field Card the bottom; the map centres the player in the gap between. */
export const MAP_PAD = { top: 150, bottom: 330 };
export const AVATAR_SHIFT = (MAP_PAD.top - MAP_PAD.bottom) / 2;
export const H3_RES = 10;
export const GRID_RADIUS = 12;

export type Discovery = { rarity: 'common' | 'rare' | 'legendary'; hint: 0 | 1 };
export type CellRef = { id: string; d: number };
type StaticProps = { id: string; current: 0 | 1; biodiversity: number; discoveries: number };
export type HexGeometry = {
  originId: string;
  cells: CellRef[];
  features: Feature<Polygon, StaticProps>[];
  discoveries: FeatureCollection<Point, Discovery>;
};

function hash(s: string, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** All cells in the live grid with their ring distance from the player's cell. */
export function gridCells(originId: string): CellRef[] {
  return gridDisk(originId, GRID_RADIUS).map((id) => ({ id, d: gridDistance(originId, id) }));
}

/** Cells of one ring, sorted by id so "slot N" always means the same cell. */
export function ringCells(cells: CellRef[], ring: number): string[] {
  return cells.filter((c) => c.d === ring).map((c) => c.id).sort();
}

/** Static geometry (polygons + mock biodiversity/discoveries) for one origin. Rebuilt only when the player changes cell. */
export function buildGeometry(originId: string): HexGeometry {
  const cells = gridCells(originId);
  const features: HexGeometry['features'] = [];
  const discoveries: Feature<Point, Discovery>[] = [];
  cells.forEach(({ id, d }) => {
    const boundary = cellToBoundary(id, true); // [lng, lat]
    features.push({
      type: 'Feature',
      properties: { id, current: d === 0 ? 1 : 0, biodiversity: Math.round(10 + hash(id, 1) * 85), discoveries: Math.floor(hash(id, 2) * 6) },
      geometry: { type: 'Polygon', coordinates: [[...boundary, boundary[0]]] },
    });
    const [clat, clng] = cellToLatLng(id);
    const n = d === 0 ? 2 : hash(id, 4) < (d <= 2 ? 0.7 : 0.18) ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const dx = (hash(id, 10 + i) - 0.5) * 0.0012, dy = (hash(id, 20 + i) - 0.5) * 0.0009;
      const r = hash(id, 30 + i);
      discoveries.push({ type: 'Feature', properties: { rarity: r > 0.9 ? 'legendary' : r > 0.62 ? 'rare' : 'common', hint: d >= 2 ? 1 : 0 }, geometry: { type: 'Point', coordinates: [clng + dx, clat + dy] } });
    }
  });
  return { originId, cells, features, discoveries: { type: 'FeatureCollection', features: discoveries } };
}

/** Combine static geometry with live territory + quest targets into the GeoJSON the map layers read. */
export function decorateCells(geo: HexGeometry, territory: Territory, questCells: ReadonlySet<string>): FeatureCollection<Polygon, HexCellProperties> {
  return {
    type: 'FeatureCollection',
    features: geo.features.map((f) => {
      const view = cellView(territory[f.properties.id]);
      return {
        ...f,
        properties: {
          ...f.properties,
          state: view.state,
          fog: f.properties.current ? 0 : view.fog,
          quest: questCells.has(f.properties.id) ? 1 : 0,
          mine: view.mine,
          rivalName: view.rival ? rivalName(view.rival.id) : '',
          rivalPts: view.rival?.pts ?? 0,
        },
      };
    }),
  };
}

export function questPoints(cellIds: ReadonlySet<string>): FeatureCollection<Point> {
  return { type: 'FeatureCollection', features: [...cellIds].map((id) => { const [lat, lng] = cellToLatLng(id); return { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [lng, lat] } }; }) };
}
