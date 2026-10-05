import type { Form } from '../dex/fieldGuide';
import { SPECIES, type Species } from '../dex/species';
import { learnset, movesetOf } from './moves';
import type { Companion, Difficulty, Fighter, MoveState, Type } from './types';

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

/** Plants "bloom" (evolve) at this level: +20% health and attack, and a gold star. */
export const bloomLevel = (id: string) => 12 + 2 * BY_ID[id].rarity;
export const isBloomed = (id: string, level: number) => level >= bloomLevel(id);
const BLOOM_BONUS = 1.2;
export const BOSS_HP = 2.6;
export const BOSS_ATK = 1.4;
export const ELITE_HP = 1.5;
export const ELITE_ATK = 1.15;
/** normal: wild and trainers. elite: a Blight Lord's escort. boss: the Blight Lord itself. */
export type Tier = 'normal' | 'elite' | 'boss';

export const HP_PER_LEVEL = 7;
export const ATK_PER_LEVEL = 3;
export const maxHpOf = (id: string, level: number) => Math.round((30 + 5 * BY_ID[id].rarity + HP_FORM[BY_ID[id].form] + level * HP_PER_LEVEL) * (isBloomed(id, level) ? BLOOM_BONUS : 1));
export const atkOf = (id: string, level: number) => Math.round((6 + 2 * BY_ID[id].rarity + ATK_FORM[BY_ID[id].form] + level * ATK_PER_LEVEL) * (isBloomed(id, level) ? BLOOM_BONUS : 1));

export const xpNeeded = (level: number) => level * 30;

/** Enemy level and health shift with the difficulty the player picked. */
export const DIFFICULTY: Record<Difficulty, { levels: number; hp: number; label: string }> = {
  easy: { levels: -1, hp: 0.85, label: 'EASY' }, normal: { levels: 0, hp: 1, label: 'NORMAL' }, hard: { levels: 3, hp: 1.2, label: 'HARD' },
};

const toMoves = (id: string, level: number): MoveState[] => movesetOf(id, typeOf(id), BY_ID[id].form, level).map((m) => ({ ...m, left: m.pp }));
/** Every move a species can learn, for the team screen. */
export const learnsetOf = (id: string) => learnset(id, typeOf(id), BY_ID[id].form);

export function fighterOf(c: Pick<Companion, 'uid' | 'speciesId' | 'level' | 'hp'>, scale = { hp: 1, atk: 1 }): Fighter {
  const maxHp = Math.round(maxHpOf(c.speciesId, c.level) * scale.hp);
  return {
    uid: c.uid, speciesId: c.speciesId, name: BY_ID[c.speciesId].common, level: c.level, hp: Math.min(c.hp > 0 ? c.hp : 0, maxHp), maxHp,
    atk: Math.round(atkOf(c.speciesId, c.level) * scale.atk), type: typeOf(c.speciesId), mends: 2, guard: false,
    moves: toMoves(c.speciesId, c.level), atkStage: 0, defStage: 0, status: null, bloomed: isBloomed(c.speciesId, c.level),
  };
}

/** A foe at full health. Bosses get a bigger health pool, harder hits and always their full move set. */
export function foeOf(speciesId: string, level: number, tier: Tier | boolean = 'normal', uid = `foe-${speciesId}-${level}`, difficulty: Difficulty = 'normal'): Fighter {
  const t: Tier = tier === true ? 'boss' : tier === false ? 'normal' : tier;
  const d = DIFFICULTY[difficulty];
  const lvl = Math.max(1, level + (t === 'boss' ? Math.ceil(d.levels / 2) : d.levels));
  const scale = t === 'boss' ? { hp: BOSS_HP * d.hp, atk: BOSS_ATK } : t === 'elite' ? { hp: ELITE_HP * d.hp, atk: ELITE_ATK } : { hp: d.hp, atk: 1 };
  const f = fighterOf({ uid, speciesId, level: lvl, hp: 9999 }, scale);
  return { ...f, hp: f.maxHp, moves: toMoves(speciesId, t === 'normal' ? lvl : Math.max(lvl, 14)) };
}
