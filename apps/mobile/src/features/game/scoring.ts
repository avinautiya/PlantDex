import type { Species } from '../dex/species';

/**
 * Points for one sighting. Rarer plants score more; natives get a small bonus; invasives get a larger
 * "stewardship" bonus because documenting them is useful data; the first sighting of a species earns a discovery bonus.
 */
export function sightingPoints(species: Pick<Species, 'rarity' | 'status'>, firstOfSpecies: boolean): number {
  return 10 * species.rarity + (species.status === 'native' ? 5 : species.status === 'invasive' ? 10 : 0) + (firstOfSpecies ? 15 : 0);
}
