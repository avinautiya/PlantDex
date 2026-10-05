import { between, pick, type Rng } from './rng';
import type { RegionId } from './types';

export type Region = {
  id: RegionId; title: string; tag: string;
  natives: string[]; blight: string[];
  levels: [number, number];
  boss: { speciesId: string; level: number; name: string };
  guardian: string;
  /** What must be restored before this region can be entered. */
  requires: RegionId | null;
};

/** Natives are befriended; Blight (invasive plants) is fought. Only invasive species are Blight. */
export const REGIONS: Record<RegionId, Region> = {
  prairie: { id: 'prairie', title: 'Blackland Prairie', tag: 'OPEN SUN', natives: ['bluebonnet', 'paintbrush', 'firewheel', 'blackeyed', 'mexicanhat', 'sunflower', 'bluestem', 'bluesage', 'verbena', 'winecup', 'beebalm', 'milkweed', 'switchgrass', 'indiangrass'], blight: ['johnsongrass', 'honeysuckle'], levels: [4, 7], boss: { speciesId: 'johnsongrass', level: 11, name: 'Johnsongrass King' }, guardian: 'bluebonnet', requires: null },
  timbers: { id: 'timbers', title: 'Cross Timbers', tag: 'OAK WOODS', natives: ['redbud', 'postoak', 'beautyberry', 'turkscap', 'redcedar', 'poisonivy', 'mexplum', 'possumhaw', 'frostweed'], blight: ['privet', 'chinaberry', 'honeysuckle'], levels: [8, 11], boss: { speciesId: 'privet', level: 15, name: 'Privet Thicket' }, guardian: 'redbud', requires: 'prairie' },
  creek: { id: 'creek', title: 'Creek Bottom', tag: 'WET SHADE', natives: ['pecan', 'cedarelm', 'buroak', 'beautyberry', 'turkscap', 'sycamore', 'cottonwood', 'starhibiscus'], blight: ['tallow', 'privet', 'arundo'], levels: [12, 15], boss: { speciesId: 'tallow', level: 19, name: 'Tallow Tyrant' }, guardian: 'buroak', requires: 'timbers' },
  town: { id: 'town', title: 'Town and Garden', tag: 'URBAN EDGE', natives: ['liveoak', 'pricklypear', 'crapemyrtle', 'dandelion', 'bermuda', 'bluesage', 'winecup', 'mexplum'], blight: ['bradford', 'tallow', 'johnsongrass', 'chinaberry'], levels: [15, 19], boss: { speciesId: 'tallow', level: 23, name: 'Everbloom Prime' }, guardian: 'liveoak', requires: 'creek' },
};
export const REGION_ORDER: RegionId[] = ['prairie', 'timbers', 'creek', 'town'];
export const BLIGHT_NEEDED = 4;
/** Blight to clear before a habitat's Blight Lord will fight. Chapter 1 is gentler. */
export const blightNeeded = (region: RegionId) => (region === 'prairie' ? 3 : BLIGHT_NEEDED);

export type Encounter = { kind: 'befriend' | 'battle'; speciesId: string; level: number };

/** Natives you do not own yet are favoured, so a collection fills up. */
export function rollEncounter(region: Region, owned: ReadonlySet<string>, r: Rng): Encounter {
  const level = between(r, region.levels[0], region.levels[1]);
  if (r() < 0.55) {
    const fresh = region.natives.filter((s) => !owned.has(s));
    const pool = fresh.length > 0 && r() < 0.75 ? fresh : region.natives;
    return { kind: 'befriend', speciesId: pick(r, pool), level };
  }
  return { kind: 'battle', speciesId: pick(r, region.blight), level };
}

/** Roughly one surprise encounter every 20 grass steps, never twice within 3 steps. */
export const shouldEncounter = (sinceLast: number, r: Rng) => sinceLast >= 3 && r() < 0.05;
