import type { FeatureCollection, Polygon } from 'geojson';
import type { HexCellProperties } from '../../types/world';

const center: [number, number] = [-96.8236, 33.1507];

function hexagon([longitude, latitude]: [number, number], radius = 0.00165): [number, number][] {
  return Array.from({ length: 7 }, (_, index) => {
    const angle = (Math.PI / 180) * (60 * index - 30);
    return [longitude + radius * Math.cos(angle), latitude + radius * Math.sin(angle)];
  });
}

const cells: { id: string; offset: [number, number]; state: HexCellProperties['state']; biodiversity: number; discoveries: number }[] = [
  { id: '8a2a10a2b59ffff', offset: [0, 0], state: 'self', biodiversity: 78, discoveries: 5 },
  { id: '8a2a10a2b4fffff', offset: [0.0028, 0], state: 'explored', biodiversity: 54, discoveries: 2 },
  { id: '8a2a10a2b57ffff', offset: [-0.0028, 0], state: 'unexplored', biodiversity: 12, discoveries: 0 },
  { id: '8a2a10a2b5fffff', offset: [0.0014, 0.00235], state: 'contested', biodiversity: 91, discoveries: 7 },
  { id: '8a2a10a2b43ffff', offset: [-0.0014, 0.00235], state: 'other', biodiversity: 63, discoveries: 4 },
  { id: '8a2a10a2b47ffff', offset: [0.0014, -0.00235], state: 'explored', biodiversity: 38, discoveries: 1 },
  { id: '8a2a10a2b4bffff', offset: [-0.0014, -0.00235], state: 'unexplored', biodiversity: 10, discoveries: 0 },
];

export const mockHexCells: FeatureCollection<Polygon, HexCellProperties> = {
  type: 'FeatureCollection',
  features: cells.map((cell) => ({
    type: 'Feature',
    properties: { id: cell.id, state: cell.state, biodiversity: cell.biodiversity, discoveries: cell.discoveries },
    geometry: { type: 'Polygon', coordinates: [hexagon([center[0] + cell.offset[0], center[1] + cell.offset[1]])] },
  })),
};
