import { movesOf, multiplier } from './stats';
import type { Fighter } from './types';
import type { Rng } from './rng';

/**
 * Turn-based battle. Native plants never fight each other for real: foes are invasive "Blight" plants
 * or friendly sparring partners. Pure and immutable so it is easy to test.
 */
export type Battle = {
  allies: Fighter[];
  active: number;
  foes: Fighter[];
  foe: number;
  seeds: number;
  /** Nectar: heals fully. */
  nectar: number;
  boss: boolean;
  friendly: boolean;
  log: string[];
  /** Player must pick a replacement after a faint. */
  forced: boolean;
  phase: 'choose' | 'won' | 'lost';
  /** Allies that took part (earn XP). */
  participants: string[];
};

export type Act = { k: 'move'; i: 0 | 1 } | { k: 'mend' } | { k: 'guard' } | { k: 'seed' } | { k: 'nectar' } | { k: 'switch'; to: number };

export function newBattle(allies: Fighter[], foes: Fighter[], seeds: number, opts: { boss?: boolean; friendly?: boolean; nectar?: number } = {}): Battle {
  const active = Math.max(0, allies.findIndex((a) => a.hp > 0));
  return { allies, active, foes, foe: 0, seeds, nectar: opts.nectar ?? 0, boss: !!opts.boss, friendly: !!opts.friendly, log: [`${foes[0].name} appears!`], forced: false, phase: 'choose', participants: [allies[active].uid] };
}

const replace = <T,>(list: T[], i: number, v: T) => list.map((x, j) => (j === i ? v : x));

/** Tuned so an even fight lasts roughly 6 turns and a type advantage saves about 2. */
export const DMG_SCALE = 0.3;

function damage(att: Fighter, defType: Fighter['type'], power: number, type: Fighter['type'], guarded: boolean, r: Rng) {
  const base = (power + att.atk * 0.6) * DMG_SCALE * multiplier(type, defType) * (0.9 + r() * 0.2);
  return Math.max(1, Math.round(guarded ? base * 0.5 : base));
}

/** XP a win is worth: bigger for higher-level foes and bosses. */
export const xpFor = (b: Battle) => b.foes.reduce((n, f) => n + f.level * (b.boss ? 24 : 12), 0);

export function act(b: Battle, a: Act, r: Rng): Battle {
  if (b.phase !== 'choose') return b;
  let s: Battle = { ...b, log: [] };
  const log = (t: string) => { s = { ...s, log: [...s.log, t] }; };
  const me = () => s.allies[s.active];
  const foe = () => s.foes[s.foe];

  if (s.forced && a.k !== 'switch') return b;

  // ---- player action
  let spentTurn = true;
  if (a.k === 'move') {
    const mv = movesOf(me().speciesId)[a.i];
    const m = multiplier(mv.type, foe().type);
    const d = damage(me(), foe().type, mv.power, mv.type, foe().guard, r);
    s = { ...s, foes: replace(s.foes, s.foe, { ...foe(), hp: Math.max(0, foe().hp - d), guard: false }) };
    log(`${me().name} uses ${mv.name}! ${d} damage.${m > 1 ? ' Super effective!' : m < 1 ? ' Not very effective.' : ''}`);
  } else if (a.k === 'mend') {
    if (me().mends <= 0) { return { ...b, log: ['No mends left.'] }; }
    const heal = Math.round(me().maxHp * 0.35);
    s = { ...s, allies: replace(s.allies, s.active, { ...me(), hp: Math.min(me().maxHp, me().hp + heal), mends: me().mends - 1 }) };
    log(`${me().name} mends ${heal} HP.`);
  } else if (a.k === 'guard') {
    s = { ...s, allies: replace(s.allies, s.active, { ...me(), guard: true }) };
    log(`${me().name} braces.`);
  } else if (a.k === 'seed') {
    if (s.seeds <= 0 || me().hp >= me().maxHp) return { ...b, log: [s.seeds <= 0 ? 'No seed packs.' : 'Already full.'] };
    const heal = Math.round(me().maxHp * 0.5);
    s = { ...s, seeds: s.seeds - 1, allies: replace(s.allies, s.active, { ...me(), hp: Math.min(me().maxHp, me().hp + heal) }) };
    log(`Seed pack: ${me().name} recovers ${heal} HP.`);
  } else if (a.k === 'nectar') {
    if (s.nectar <= 0 || me().hp >= me().maxHp) return { ...b, log: [s.nectar <= 0 ? 'No nectar.' : 'Already full.'] };
    s = { ...s, nectar: s.nectar - 1, allies: replace(s.allies, s.active, { ...me(), hp: me().maxHp }) };
    log(`Nectar: ${me().name} is fully restored.`);
  } else {
    if (a.to === s.active || !s.allies[a.to] || s.allies[a.to].hp <= 0) return { ...b, log: ['Cannot switch there.'] };
    spentTurn = !s.forced;
    s = { ...s, active: a.to, forced: false, participants: s.participants.includes(s.allies[a.to].uid) ? s.participants : [...s.participants, s.allies[a.to].uid] };
    log(`Go, ${me().name}!`);
  }

  // ---- foe fainted?
  if (foe().hp <= 0) {
    log(`${foe().name} is ${s.friendly ? 'done sparring' : 'cleared'}!`);
    if (s.foe + 1 >= s.foes.length) return { ...s, phase: 'won' };
    s = { ...s, foe: s.foe + 1 };
    log(`${foe().name} steps up!`);
    return s;
  }
  if (!spentTurn) return s;

  // ---- foe action
  const [m1, m2] = movesOf(foe().speciesId);
  const guardRoll = r() < 0.2;
  if (guardRoll) {
    s = { ...s, foes: replace(s.foes, s.foe, { ...foe(), guard: true }) };
    log(`${foe().name} braces.`);
  } else {
    const mv = r() < 0.7 ? m1 : m2;
    const d = damage(foe(), me().type, mv.power, mv.type, me().guard, r);
    s = { ...s, allies: replace(s.allies, s.active, { ...me(), hp: Math.max(0, me().hp - d), guard: false }) };
    log(`${foe().name} uses ${mv.name}. ${d} damage.`);
  }
  if (me().hp <= 0) {
    log(`${me().name} is too tired to go on.`);
    if (!s.allies.some((x) => x.hp > 0)) return { ...s, phase: 'lost' };
    return { ...s, forced: true };
  }
  return s;
}
