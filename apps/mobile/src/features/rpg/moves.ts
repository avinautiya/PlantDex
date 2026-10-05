import type { MoveDef, Type } from './types';
import type { Form } from '../dex/fieldGuide';

/**
 * Every plant learns up to four moves as it levels up:
 *   L1  a strike of its own type          L4  a utility move from its plant form
 *   L8  a coverage strike or a drain      L14 a heavy strike (few uses)
 */
const BEATS: Record<Type, Type> = { ROOT: 'LEAF', LEAF: 'BLOOM', BLOOM: 'ROOT' };
const STRIKE: Record<Type, [string, string]> = { ROOT: ['Root Slam', 'Stonebreak'], LEAF: ['Leaf Lash', 'Razor Blades'], BLOOM: ['Pollen Burst', 'Petal Storm'] };
const DRAIN: Record<Type, string> = { ROOT: 'Taproot', LEAF: 'Sap Drain', BLOOM: 'Nectar Drain' };

const UTILITY: Record<Form, Omit<MoveDef, 'unlock' | 'type'>> = {
  tree: { id: 'fortify', name: 'Fortify Bark', kind: 'fortify', power: 0, pp: 6, note: 'Raises your defence.' },
  cactus: { id: 'spines', name: 'Spine Guard', kind: 'fortify', power: 0, pp: 6, note: 'Raises your defence.' },
  wildflower: { id: 'sip', name: 'Nectar Sip', kind: 'heal', power: 0, pp: 5, note: 'Heals about a third of your health.' },
  grass: { id: 'smother', name: 'Smother', kind: 'weaken', power: 0, pp: 8, note: "Lowers the foe's attack." },
  shrub: { id: 'wilt', name: 'Wilt Spores', kind: 'wilt', power: 0, pp: 6, note: 'The foe loses health each turn.' },
  vine: { id: 'entangle', name: 'Entangle', kind: 'entangle', power: 12, pp: 8, note: 'Chance to tangle the foe so it loses a turn.' },
};

const hashId = (id: string) => { let h = 7; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h; };

/** All four moves a species can ever learn (with unlock levels). */
export function learnset(speciesId: string, t: Type, form: Form): MoveDef[] {
  const c = BEATS[t];
  const third: MoveDef = hashId(speciesId) % 2 === 0
    ? { id: `cover_${c}`, name: STRIKE[c][0], type: c, kind: 'damage', power: 18, pp: 18, unlock: 8, note: `A ${c} strike that covers a weakness.` }
    : { id: `drain_${t}`, name: DRAIN[t], type: t, kind: 'drain', power: 16, pp: 10, unlock: 8, note: 'Damages the foe and heals you.' };
  return [
    { id: `strike_${t}`, name: STRIKE[t][0], type: t, kind: 'damage', power: 22, pp: 25, unlock: 1, note: `A reliable ${t} strike.` },
    { ...UTILITY[form], type: t, unlock: 4 },
    third,
    { id: `heavy_${t}`, name: STRIKE[t][1], type: t, kind: 'damage', power: 34, pp: 5, unlock: 14, note: 'A heavy strike. Few uses.' },
  ];
}
export const movesetOf = (speciesId: string, t: Type, form: Form, level: number): MoveDef[] => learnset(speciesId, t, form).filter((m) => m.unlock <= level);
