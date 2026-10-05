import { SPECIES } from '../dex/species';
import { shuffle, type Rng } from './rng';

/**
 * Befriending a wild native plant means giving it the right habitat. Kits are a coarse, game-friendly
 * grouping of light and moisture needs. Written from general botanical knowledge; verify before publishing.
 */
export type Kit = 'sunny_dry' | 'sunny_moist' | 'shady_moist' | 'wet_bank';
export const KIT_LABEL: Record<Kit, string> = { sunny_dry: 'SUNNY AND DRY', sunny_moist: 'SUNNY AND MOIST', shady_moist: 'SHADY AND MOIST', wet_bank: 'WET BANK' };

export const KIT_OF: Record<string, Kit> = {
  bluebonnet: 'sunny_dry', paintbrush: 'sunny_dry', firewheel: 'sunny_dry', mexicanhat: 'sunny_dry', bluestem: 'sunny_dry', pricklypear: 'sunny_dry',
  redcedar: 'sunny_dry', postoak: 'sunny_dry', liveoak: 'sunny_dry', bermuda: 'sunny_dry',
  blackeyed: 'sunny_moist', sunflower: 'sunny_moist', crapemyrtle: 'sunny_moist', cedarelm: 'sunny_moist', dandelion: 'sunny_moist', johnsongrass: 'sunny_moist',
  turkscap: 'shady_moist', beautyberry: 'shady_moist', poisonivy: 'shady_moist', redbud: 'shady_moist', privet: 'shady_moist',
  pecan: 'wet_bank', buroak: 'wet_bank', tallow: 'wet_bank',
};

const KITS = Object.keys(KIT_LABEL) as Kit[];
/** Three options including the right one, shuffled. */
export function kitOptions(speciesId: string, r: Rng): Kit[] {
  const right = KIT_OF[speciesId];
  const wrong = shuffle(r, KITS.filter((k) => k !== right)).slice(0, 2);
  return shuffle(r, [right, ...wrong]);
}
export const rightKit = (speciesId: string, chosen: Kit) => KIT_OF[speciesId] === chosen;
export const habitatClue = (speciesId: string) => SPECIES.find((s) => s.id === speciesId)!.habitat;
