import { mapPalette as P } from './palette';

/**
 * PlantDex base map style. One definition, two tile "schemas":
 *  - 'mapbox'       Mapbox Streets v8 (production, native)
 *  - 'openmaptiles' OpenFreeMap (web dev preview, no token)
 * Layer order, palette, patterns and zoom rules are shared; only source-layer names and classes differ.
 * No text layers on purpose (no glyphs, no label clutter).
 */
export type StyleLayer = Record<string, any>;
type Ref = { sourceLayer: string; filter?: any };
export type TileSchema = {
  id: 'mapbox' | 'openmaptiles';
  source: Record<string, any>;
  green: Ref[]; wood: Ref[]; sand: Ref[]; urban: Ref[];
  water: Ref[]; waterway: Ref[]; building: Ref[];
  roadMajor: Ref; roadStreet: Ref; roadService: Ref; roadTrail: Ref;
};

const classIn = (list: string[]) => ['match', ['get', 'class'], list, true, false];
const lines = ['==', ['geometry-type'], 'LineString'];
const all = (...f: any[]) => { const x = f.filter(Boolean); return x.length === 1 ? x[0] : ['all', ...x]; };

export const mapboxSchema: TileSchema = {
  id: 'mapbox',
  source: { type: 'vector', url: 'mapbox://mapbox.mapbox-streets-v8' },
  green: [{ sourceLayer: 'landuse', filter: classIn(['park', 'grass', 'pitch', 'cemetery', 'golf_course']) }],
  wood: [{ sourceLayer: 'landuse', filter: classIn(['wood', 'scrub']) }],
  sand: [{ sourceLayer: 'landuse', filter: classIn(['sand']) }],
  urban: [{ sourceLayer: 'landuse', filter: classIn(['residential', 'commercial_area', 'industrial', 'school', 'hospital', 'airport', 'parking']) }],
  water: [{ sourceLayer: 'water' }], waterway: [{ sourceLayer: 'waterway' }],
  building: [{ sourceLayer: 'building', filter: ['!=', ['get', 'underground'], 'true'] }],
  roadMajor: { sourceLayer: 'road', filter: all(lines, classIn(['motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link']), ['!=', ['get', 'structure'], 'tunnel']) },
  roadStreet: { sourceLayer: 'road', filter: all(lines, classIn(['tertiary', 'tertiary_link', 'street', 'street_limited']), ['!=', ['get', 'structure'], 'tunnel']) },
  roadService: { sourceLayer: 'road', filter: all(lines, classIn(['service']), ['!=', ['get', 'structure'], 'tunnel']) },
  roadTrail: { sourceLayer: 'road', filter: all(lines, classIn(['path', 'track', 'pedestrian']), ['!=', ['get', 'structure'], 'tunnel']) },
};

export const openMapTilesSchema: TileSchema = {
  id: 'openmaptiles',
  source: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
  green: [{ sourceLayer: 'park' }, { sourceLayer: 'landcover', filter: classIn(['grass']) }, { sourceLayer: 'landuse', filter: classIn(['pitch', 'playground', 'cemetery']) }],
  wood: [{ sourceLayer: 'landcover', filter: classIn(['wood']) }],
  sand: [{ sourceLayer: 'landcover', filter: classIn(['sand']) }],
  urban: [{ sourceLayer: 'landuse', filter: classIn(['residential', 'commercial', 'industrial', 'retail', 'school', 'hospital']) }],
  water: [{ sourceLayer: 'water' }], waterway: [{ sourceLayer: 'waterway' }],
  building: [{ sourceLayer: 'building' }],
  roadMajor: { sourceLayer: 'transportation', filter: all(lines, classIn(['motorway', 'trunk', 'primary', 'secondary']), ['!=', ['get', 'brunnel'], 'tunnel']) },
  roadStreet: { sourceLayer: 'transportation', filter: all(lines, classIn(['tertiary', 'minor']), ['!=', ['get', 'brunnel'], 'tunnel']) },
  roadService: { sourceLayer: 'transportation', filter: all(lines, classIn(['service']), ['!=', ['get', 'brunnel'], 'tunnel']) },
  roadTrail: { sourceLayer: 'transportation', filter: all(lines, classIn(['path', 'track']), ['!=', ['get', 'brunnel'], 'tunnel']) },
};

const zoomStops = (base: number, stops: [number, number][]) => ['interpolate', ['exponential', base], ['zoom'], ...stops.flat()];
const SRC = 'tiles';

const layersFrom = (id: string, refs: Ref[], spec: StyleLayer): StyleLayer[] =>
  refs.map((r, i) => ({ id: `${id}-${i}`, source: SRC, 'source-layer': r.sourceLayer, ...(r.filter ? { filter: r.filter } : {}), ...spec }));
const lineLayer = (id: string, ref: Ref, spec: StyleLayer): StyleLayer =>
  ({ id, source: SRC, 'source-layer': ref.sourceLayer, ...(ref.filter ? { filter: ref.filter } : {}), ...spec });

const roadStops: Record<'major' | 'street' | 'service', [number, number][]> = {
  major: [[11, 1.4], [14, 4], [16, 8], [18, 16]],
  street: [[13, 0.8], [14, 2.4], [16, 5.5], [18, 11]],
  service: [[15, 1.2], [16, 3], [18, 6]],
};
/** ['zoom'] must stay the direct input of the interpolate, so casing is baked into the stops. */
const roadWidth = (k: keyof typeof roadStops, extra = 0) => zoomStops(1.4, roadStops[k].map(([z, w]) => [z, w + extra] as [number, number]));

export function buildBaseStyle(schema: TileSchema) {
  const roadCase = (id: string, ref: Ref, k: keyof typeof roadStops, minzoom: number) => lineLayer(`${id}-case`, ref, { type: 'line', minzoom, layout: { 'line-cap': 'butt', 'line-join': 'miter' }, paint: { 'line-color': P.roadCasing, 'line-width': roadWidth(k, 2.4) } });
  const roadFill = (id: string, ref: Ref, k: keyof typeof roadStops, minzoom: number) => lineLayer(id, ref, { type: 'line', minzoom, layout: { 'line-cap': 'butt', 'line-join': 'miter' }, paint: { 'line-color': P.roadFill, 'line-width': roadWidth(k) } });

  const layers: StyleLayer[] = [
    { id: 'land', type: 'background', paint: { 'background-color': P.land } },
    // biomes
    ...layersFrom('urban', schema.urban, { type: 'fill', paint: { 'fill-color': P.urban } }),
    ...layersFrom('sand', schema.sand, { type: 'fill', paint: { 'fill-color': P.sand } }),
    ...layersFrom('green', schema.green, { type: 'fill', paint: { 'fill-color': P.green } }),
    ...layersFrom('wood', schema.wood, { type: 'fill', paint: { 'fill-color': P.wood } }),
    ...layersFrom('green-tex', schema.green, { type: 'fill', minzoom: 14, paint: { 'fill-pattern': 'grass-tuft', 'fill-opacity': zoomStops(1, [[14, 0.0], [15, 1]]) } }),
    ...layersFrom('wood-tex', schema.wood, { type: 'fill', minzoom: 13.5, paint: { 'fill-pattern': 'canopy', 'fill-opacity': zoomStops(1, [[13.5, 0.0], [14.5, 1]]) } }),
    // water
    ...layersFrom('water', schema.water, { type: 'fill', paint: { 'fill-color': P.water } }),
    ...layersFrom('water-wave', schema.water, { type: 'fill', minzoom: 13, paint: { 'fill-pattern': 'water-wave', 'fill-opacity': 0.9 } }),
    ...layersFrom('water-edge', schema.water, { type: 'line', paint: { 'line-color': P.waterEdge, 'line-width': zoomStops(1.3, [[11, 0.8], [16, 2], [18, 3]]) } }),
    ...schema.waterway.map((r, i) => lineLayer(`waterway-${i}`, r, { type: 'line', paint: { 'line-color': P.water, 'line-width': zoomStops(1.4, [[12, 0.8], [15, 2.5], [18, 8]]) }, layout: { 'line-cap': 'butt', 'line-join': 'miter' } })),
    // buildings: pixel shadow then flat block
    ...layersFrom('building-shadow', schema.building, { type: 'fill', minzoom: 15.2, paint: { 'fill-color': P.buildingShadow, 'fill-opacity': 0.55, 'fill-translate': [3, 3] } }),
    ...layersFrom('building', schema.building, { type: 'fill', minzoom: 15.2, paint: { 'fill-color': P.building, 'fill-outline-color': P.buildingEdge } }),
    // roads: all casings first, then all fills, so junctions merge into clean blocky crossings
    roadCase('service', schema.roadService, 'service', 15.2),
    roadCase('street', schema.roadStreet, 'street', 13.2),
    roadCase('major', schema.roadMajor, 'major', 9),
    roadFill('service', schema.roadService, 'service', 15.2),
    roadFill('street', schema.roadStreet, 'street', 13.2),
    roadFill('major', schema.roadMajor, 'major', 9),
    // trails: dashed earth, clearly not roads
    lineLayer('trail', schema.roadTrail, { type: 'line', minzoom: 14.2, layout: { 'line-cap': 'butt', 'line-join': 'miter' }, paint: { 'line-color': P.trail, 'line-width': zoomStops(1.3, [[14, 1.5], [16, 3], [18, 5]]), 'line-dasharray': [1.1, 1.1] } }),
  ];
  return { version: 8 as const, name: 'PlantDex Pixel', sources: { [SRC]: schema.source }, layers };
}
