import { SPECIES } from '../dex/species';
import type { Cond } from './script';
import type { RpgState } from './types';

export type QuestDef = {
  id: string; title: string; main?: boolean;
  /** First matching line is the current objective. */
  objectives: { when?: Cond; text: string }[];
  /** Extra line showing live progress. */
  progress?: (s: RpgState) => string;
};

export const QUESTS: Record<string, QuestDef> = {
  vault: { id: 'vault', title: 'Open the Seed Vault', main: true, objectives: [
    { when: { not: 'prologue_done' }, text: 'Talk to Elder Moss in Seedhaven.' },
    { when: { not: 'seed1' }, text: 'Find the Bluebonnet seed in the Blackland Prairie (south).' },
    { when: { not: 'seed2' }, text: 'Find the Redbud seed in the Cross Timbers (north).' },
    { when: { not: 'seed3' }, text: 'Find the Bur Oak seed in Creek Bottom (east).' },
    { when: { not: 'seed4' }, text: 'Find the Live Oak seed in Brickfield (west).' },
    { when: { not: 'vault_open' }, text: 'Bring the four seeds to Elder Moss.' },
    { when: { not: 'heart_down' }, text: 'Enter the Seed Vault and stop the Blight Heart.' },
    { text: 'Replant Greenwood.' },
  ] },
  herbarium: { id: 'herbarium', title: "The Elder's Herbarium", objectives: [
    { when: { species: 8 }, text: 'Show Elder Moss your Herbarium.' },
    { text: 'Befriend 8 different kinds of native plant.' },
  ], progress: (s) => `Kinds befriended: ${Math.min(8, new Set(s.roster.map((c) => c.speciesId)).size)}/8` },
  checkpoint: { id: 'checkpoint', title: 'The Everbloom fence', objectives: [
    { when: { flag: 'pump_off' }, text: 'Done. The sprinklers are off.' },
    { when: { all: [{ flag: 'tr:prairie-grunt-0' }, { flag: 'tr:prairie-grunt-1' }] }, text: 'Find the Everbloom barn north of the fence. Shut the valve.' },
    { text: 'Get past the Everbloom crew at the fence.' },
  ] },
  pouch: { id: 'pouch', title: "Sol's lost pouch", objectives: [
    { when: { item: 'pouch' }, text: 'Return the pouch to Ranger Sol.' },
    { text: 'Find the pouch: a chest behind vines (needs LEAF).' },
  ] },
  flowers: { id: 'flowers', title: 'Wildflower count', objectives: [
    { when: { wildflowers: 3 }, text: 'Tell Fern in the library.' },
    { text: 'Befriend 3 different WILDFLOWERS (check the Herbarium for which plants count).' },
  ], progress: (s) => { const got = s.roster.filter((c) => SPECIES.find((x) => x.id === c.speciesId)?.form === 'wildflower').map((c) => SPECIES.find((x) => x.id === c.speciesId)!.common); return `Wildflowers: ${Math.min(3, got.length)}/3${got.length ? ` (${got.join(', ')})` : ''}`; } },
  monarch: { id: 'monarch', title: 'Milkweed for monarchs', objectives: [
    { when: { owns: 'milkweed' }, text: 'Tell Fern.' },
    { text: 'Befriend a Green Milkweed in the Blackland Prairie. It has green-white clusters and milky sap.' },
  ] },
  weeds: { id: 'weeds', title: 'Neighborly weeds', objectives: [
    { when: { blight: 'town', min: 3 }, text: 'Tell Clerk Dot.' },
    { text: 'Clear 3 Blight in Brickfield.' },
  ] },
  lily: { id: 'lily', title: "Reed's creek", objectives: [
    { when: { blight: 'creek', min: 3 }, text: 'Talk to Reed.' },
    { text: 'Clear 3 Blight in Creek Bottom.' },
  ] },
};
