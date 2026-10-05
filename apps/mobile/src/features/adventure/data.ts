import type { Expedition } from './types';

const node = (exp: string, n: number, kind: 'encounter' | 'survey' | 'trap' | 'boss', title: string, speciesIds: string[]) =>
  ({ id: `${exp}-${n}`, kind, title, speciesIds, maxMistakes: kind === 'boss' ? 2 : 1 });

/** Real North Texas habitats, built from the same species catalogue as the dex. */
export const EXPEDITIONS: Expedition[] = [
  { id: 'prairie', title: 'Blackland Prairie', tag: 'OPEN SUN', color: '#C9B458', nodes: [
    node('prairie', 1, 'encounter', 'Blue carpet', ['bluebonnet']),
    node('prairie', 2, 'encounter', 'Wheel of fire', ['firewheel']),
    node('prairie', 3, 'survey', 'Prairie walk', ['paintbrush', 'mexicanhat']),
    node('prairie', 4, 'trap', 'Mixed-up notes', ['blackeyed', 'sunflower']),
    node('prairie', 5, 'boss', 'The Johnsongrass flats', ['bluestem', 'johnsongrass', 'sunflower', 'blackeyed']),
  ] },
  { id: 'timbers', title: 'Cross Timbers', tag: 'OAK WOODS', color: '#5E8F4A', nodes: [
    node('timbers', 1, 'encounter', 'Pink before green', ['redbud']),
    node('timbers', 2, 'encounter', 'Crooked oak', ['postoak']),
    node('timbers', 3, 'survey', 'Understory', ['beautyberry', 'turkscap']),
    node('timbers', 4, 'trap', 'Leaves of three', ['poisonivy', 'redcedar']),
    node('timbers', 5, 'boss', 'The tangled fence line', ['redcedar', 'poisonivy', 'buroak', 'beautyberry']),
  ] },
  { id: 'creek', title: 'Creek Bottom', tag: 'WET SHADE', color: '#4F9AA0', nodes: [
    node('creek', 1, 'encounter', 'Nut harvest', ['pecan']),
    node('creek', 2, 'encounter', 'Fall bloomer', ['cedarelm']),
    node('creek', 3, 'survey', 'Big acorns', ['buroak', 'privet']),
    node('creek', 4, 'trap', 'Red leaf trouble', ['tallow', 'cedarelm']),
    node('creek', 5, 'boss', 'The privet thicket', ['privet', 'tallow', 'pecan', 'cedarelm']),
  ] },
  { id: 'town', title: 'Town and Garden', tag: 'URBAN EDGE', color: '#B98A5A', nodes: [
    node('town', 1, 'encounter', 'Summer street tree', ['crapemyrtle']),
    node('town', 2, 'encounter', 'Lawn puffball', ['dandelion']),
    node('town', 3, 'survey', 'Tough and spiny', ['liveoak', 'pricklypear']),
    node('town', 4, 'trap', 'Lawn mix-up', ['bermuda', 'johnsongrass']),
    node('town', 5, 'boss', 'The whole block', ['liveoak', 'crapemyrtle', 'pricklypear', 'bermuda', 'dandelion']),
  ] },
];

export const ALL_NODES = EXPEDITIONS.flatMap((e) => e.nodes);
export const NODE_BY_ID = Object.fromEntries(ALL_NODES.map((n) => [n.id, n]));
