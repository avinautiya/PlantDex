import type { Species } from '../dex/species';

export type PointOptions = { photo?: boolean; cultivated?: boolean };

/**
 * Points for one sighting. Rarer plants score more; natives get a small bonus; invasives get a larger
 * "stewardship" bonus because documenting them is useful data; the first sighting of a species earns a discovery bonus.
 * Planted/cultivated plants count for half (they say less about wild ecosystems); a photo adds 5 (evidence).
 */
export function sightingPoints(species: Pick<Species, 'rarity' | 'status'>, firstOfSpecies: boolean, opts: PointOptions = {}): number {
  const base = 10 * species.rarity + (species.status === 'native' ? 5 : species.status === 'invasive' ? 10 : 0) + (firstOfSpecies ? 15 : 0);
  return (opts.cultivated ? Math.floor(base / 2) : base) + (opts.photo ? 5 : 0);
}
