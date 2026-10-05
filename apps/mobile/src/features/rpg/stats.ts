import type { Form } from '../dex/fieldGuide';
import { SPECIES, type Species } from '../dex/species';
import type { Companion, Fighter, Type } from './types';

const BY_ID: Record<string, Species> = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
export const speciesOf = (id: string): Species => BY_ID[id];

const TYPE_OF_FORM: Record<Form, Type> = { tree: 'ROOT', cactus: 'ROOT', shrub: 'BLOOM', wildflower: 'BLOOM', grass: 'LEAF', vine: 'LEAF' };
export const typeOf = (id: string): Type => TYPE_OF_FORM[BY_ID[id].form];

const BEATS: Record<Type, Type> = { ROOT: 'LEAF', LEAF: 'BLOOM', BLOOM: 'ROOT' };
/** 1.5 when attacker's type beats the defender's, 0.67 when it loses, otherwise 1. */
export function multiplier(attack: Type, defend: Type): number {
  if (BEATS[attack] === defend) return 1.5;
  if (BEATS[defend] === attack) return 0.67;
  return 1;
}
export const beats = (t: Type): Type => BEATS[t];

const HP_FORM: Record<Form, number> = { tree: 10, cactus: 6, shrub: 2, vine: 0, grass: -2, wildflower: -4 };
const ATK_FORM: Record<Form, number> = { wildflower: 3, grass: 2, vine: 2, shrub: 0, cactus: 1, tree: -1 };

export const maxHpOf = (id: string, level: number) => Math.round(34 + 6 * BY_ID[id].rarity + HP_FORM[BY_ID[id].form] + level * 5);
export const atkOf = (id: string, level: number) => Math.round(8 + 2 * BY_ID[id].rarity + ATK_FORM[BY_ID[id].form] + level * 2);

export type Move = { name: string; type: Type; power: number };
const MOVE_NAME: Record<Type, string> = { ROOT: 'Root Slam', LEAF: 'Leaf Lash', BLOOM: 'Pollen Burst' };
/** A strong move of the plant's own type and a weaker coverage move of the type it beats. */
export function movesOf(id: string): [Move, Move] {
  const t = typeOf(id), c = BEATS[t];
  return [{ name: MOVE_NAME[t], type: t, power: 22 }, { name: MOVE_NAME[c], type: c, power: 16 }];
}

export const xpNeeded = (level: number) => level * 25;

export function fighterOf(c: Pick<Companion, 'uid' | 'speciesId' | 'level' | 'hp'>, scale = { hp: 1, atk: 1 }): Fighter {
  const maxHp = Math.round(maxHpOf(c.speciesId, c.level) * scale.hp);
  return { uid: c.uid, speciesId: c.speciesId, name: BY_ID[c.speciesId].common, level: c.level, hp: Math.min(c.hp > 0 ? c.hp : 0, maxHp), maxHp, atk: Math.round(atkOf(c.speciesId, c.level) * scale.atk), type: typeOf(c.speciesId), mends: 3, guard: false };
}

/** A foe at full health. Bosses get a bigger health pool and hit harder. */
export function foeOf(speciesId: string, level: number, boss = false, uid = `foe-${speciesId}-${level}`): Fighter {
  const f = fighterOf({ uid, speciesId, level, hp: 9999 }, boss ? { hp: 1.8, atk: 1.2 } : { hp: 1, atk: 1 });
  return { ...f, hp: f.maxHp };
}
