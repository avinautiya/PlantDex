import { mapPalette as P } from './palette';
import type { StyleLayer } from './pixelStyle';

/** Source ids shared by web (MapLibre) and native (rnmapbox). */
export const HEX_SOURCE = 'plantdex-hex';
export const QUEST_SOURCE = 'plantdex-quest';
export const DISCOVERY_SOURCE = 'plantdex-discoveries';
export const HOTSPOT_SOURCE = 'plantdex-hotspots';

const z = (...stops: [number, number][]) => ['interpolate', ['linear'], ['zoom'], ...stops.flat()];
const fogged = ['==', ['get', 'fog'], 1];
const resolved = ['==', ['get', 'fog'], 0];
const questCell = ['==', ['get', 'quest'], 1];
const stateIs = (...s: string[]) => ['match', ['get', 'state'], s, true, false];

/** Layer order is the contract: terrain (base style) < fog < texture < perimeters < activity < selection < markers. */
export function lowerHexLayers(): StyleLayer[] {
  return [
    // unresolved: deep-forest tint (never opaque) + dither with holes. Stronger zoomed out so territory reads at a distance.
    { id: 'hex-fog-tint', type: 'fill', source: HEX_SOURCE, filter: fogged, paint: { 'fill-color': P.fog, 'fill-opacity': z([14, 0.5], [15.5, 0.42], [17.5, 0.3]) } },
    { id: 'hex-fog-dither-far', type: 'fill', source: HEX_SOURCE, filter: fogged, maxzoom: 14.5, paint: { 'fill-pattern': 'fog-hi', 'fill-opacity': 0.7 } },
    { id: 'hex-fog-dither-near', type: 'fill', source: HEX_SOURCE, filter: fogged, minzoom: 14.5, paint: { 'fill-pattern': 'fog-mid', 'fill-opacity': z([14.5, 0.8], [17.5, 0.55]) } },
    // resolved: richer ground texture + faint warmth
    { id: 'hex-resolved-warm', type: 'fill', source: HEX_SOURCE, filter: resolved, paint: { 'fill-color': P.warm, 'fill-opacity': 0.07 } },
    { id: 'hex-resolved-texture', type: 'fill', source: HEX_SOURCE, filter: resolved, minzoom: 14.8, paint: { 'fill-pattern': 'explored-ground', 'fill-opacity': z([14.8, 0], [15.6, 1]) } },
    // ownership tint (restrained: perimeter does the work)
    { id: 'hex-owner-fill', type: 'fill', source: HEX_SOURCE, filter: stateIs('self', 'other', 'contested'), paint: { 'fill-color': ['match', ['get', 'state'], 'self', P.self, 'other', P.other, P.contestedA], 'fill-opacity': 0.09 } },
    // perimeters
    { id: 'hex-edge-fog', type: 'line', source: HEX_SOURCE, filter: fogged, paint: { 'line-color': P.fogDeep, 'line-opacity': 0.55, 'line-width': 1.2, 'line-dasharray': [1.5, 2] } },
    { id: 'hex-edge-explored', type: 'line', source: HEX_SOURCE, filter: stateIs('explored'), paint: { 'line-color': P.exploredEdge, 'line-opacity': 0.6, 'line-width': z([13, 1], [17, 1.8]) } },
    { id: 'hex-edge-self', type: 'line', source: HEX_SOURCE, filter: stateIs('self'), layout: { 'line-join': 'miter' }, paint: { 'line-color': P.self, 'line-width': z([13, 1.6], [17, 3.2]) } },
    { id: 'hex-edge-other', type: 'line', source: HEX_SOURCE, filter: stateIs('other'), layout: { 'line-join': 'miter' }, paint: { 'line-color': P.other, 'line-width': z([13, 1.6], [17, 3.2]) } },
    { id: 'hex-edge-contested-base', type: 'line', source: HEX_SOURCE, filter: stateIs('contested'), paint: { 'line-color': P.contestedA, 'line-width': z([13, 2], [17, 3.6]) } },
    // quest: survey-tape perimeter (yellow with ink dashes), readable from far away
    { id: 'hex-edge-quest', type: 'line', source: HEX_SOURCE, filter: questCell, paint: { 'line-color': P.quest, 'line-width': z([12, 2.4], [17, 4.2]) } },
    { id: 'hex-edge-quest-tape', type: 'line', source: HEX_SOURCE, filter: questCell, paint: { 'line-color': P.selectedB, 'line-width': z([12, 2.4], [17, 4.2]), 'line-dasharray': [1.5, 1.5] } },
  ];
}

/** Layers whose paint is stepped by a timer (one property update each; cost is independent of cell count). */
export const CONTESTED_DASH_FRAMES: number[][] = [
  [0, 4, 3], [0.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, 0.5], [3, 4, 0],
  [0, 0.5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, 0.5],
];
export const PULSE_STEPS = 12;
export const pulseOpacity = (tick: number) => 0.35 + 0.55 * (0.5 - 0.5 * Math.cos(((tick % PULSE_STEPS) / PULSE_STEPS) * Math.PI * 2));

export function animatedHexLayers(tick: number): StyleLayer[] {
  return [
    { id: 'hex-edge-contested-march', type: 'line', source: HEX_SOURCE, filter: stateIs('contested'), paint: { 'line-color': P.contestedB, 'line-width': z([13, 2], [17, 3.6]), 'line-dasharray': CONTESTED_DASH_FRAMES[tick % CONTESTED_DASH_FRAMES.length] } },
    { id: 'hex-current-field', type: 'line', source: HEX_SOURCE, filter: ['==', ['get', 'current'], 1], paint: { 'line-color': P.selectedA, 'line-width': z([13, 1.6], [17, 3]), 'line-opacity': pulseOpacity(tick) } },
  ];
}

export function selectionLayers(selectedId: string): StyleLayer[] {
  const sel = ['==', ['get', 'id'], selectedId];
  return [
    { id: 'hex-selected-fill', type: 'fill', source: HEX_SOURCE, filter: sel, paint: { 'fill-color': P.selectedA, 'fill-opacity': 0.14 } },
    { id: 'hex-selected-ink', type: 'line', source: HEX_SOURCE, filter: sel, layout: { 'line-join': 'miter' }, paint: { 'line-color': P.selectedB, 'line-width': z([13, 4.5], [17, 7]) } },
    { id: 'hex-selected-edge', type: 'line', source: HEX_SOURCE, filter: sel, layout: { 'line-join': 'miter' }, paint: { 'line-color': P.selectedA, 'line-width': z([13, 2], [17, 3.4]) } },
    // transparent hit target covering every cell so taps resolve to a cell id
    { id: 'hex-hit', type: 'fill', source: HEX_SOURCE, paint: { 'fill-color': '#000000', 'fill-opacity': 0 } },
  ];
}

const iconSize = z([14, 0.62], [17, 1]);
export function markerLayers(): StyleLayer[] {
  return [
    { id: 'discoveries', type: 'symbol', source: DISCOVERY_SOURCE, minzoom: 14.2, layout: { 'icon-image': ['match', ['get', 'rarity'], 'legendary', 'icon-bloom', 'rare', 'icon-fern', 'icon-sprout'], 'icon-size': iconSize, 'icon-anchor': 'bottom', 'icon-allow-overlap': true }, paint: { 'icon-opacity': ['case', ['==', ['get', 'hint'], 1], 0.5, 1] } },
    { id: 'quest-marker', type: 'symbol', source: QUEST_SOURCE, minzoom: 12, layout: { 'icon-image': 'icon-quest', 'icon-size': z([12, 0.8], [17, 1.3]), 'icon-allow-overlap': true } },
  ];
}

/** Real plant hotspots from iNaturalist: a halo sized by variety, a pin, and a gold ring on the one being guided to. */
export function hotspotLayers(): StyleLayer[] {
  const kinds = ['min', ['get', 'kinds'], 12];
  return [
    { id: 'hotspot-halo', type: 'circle', source: HOTSPOT_SOURCE, paint: { 'circle-radius': ['+', 10, ['*', kinds, 1.6]], 'circle-color': ['case', ['==', ['get', 'guided'], 1], '#F5B83D', '#3FD07A'], 'circle-opacity': 0.28, 'circle-stroke-width': 2, 'circle-stroke-color': ['case', ['==', ['get', 'guided'], 1], '#F5B83D', '#2F8A4A'], 'circle-stroke-opacity': 0.8 } },
    { id: 'hotspot-pin', type: 'circle', source: HOTSPOT_SOURCE, paint: { 'circle-radius': ['case', ['==', ['get', 'selected'], 1], 9, 7], 'circle-color': ['case', ['==', ['get', 'guided'], 1], '#F5B83D', '#3FD07A'], 'circle-stroke-width': 3, 'circle-stroke-color': '#14231B' } },
    { id: 'hotspot-icon', type: 'symbol', source: HOTSPOT_SOURCE, layout: { 'icon-image': 'icon-bloom', 'icon-size': z([13, 0.6], [17, 0.95]), 'icon-anchor': 'bottom', 'icon-offset': [0, -6], 'icon-allow-overlap': true } },
  ];
}
