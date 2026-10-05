import { multiplier } from './stats';
import type { Fighter, MoveState } from './types';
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

export type Act = { k: 'move'; i: number } | { k: 'mend' } | { k: 'guard' } | { k: 'seed' } | { k: 'nectar' } | { k: 'switch'; to: number };

export function newBattle(allies: Fighter[], foes: Fighter[], seeds: number, opts: { boss?: boolean; friendly?: boolean; nectar?: number } = {}): Battle {
  const active = Math.max(0, allies.findIndex((a) => a.hp > 0));
  return { allies, active, foes, foe: 0, seeds, nectar: opts.nectar ?? 0, boss: !!opts.boss, friendly: !!opts.friendly, log: [`${foes[0].name} appears!`], forced: false, phase: 'choose', participants: [allies[active].uid] };
}

/** Tuned so an even fight lasts roughly 6 turns and a type advantage saves about 2. */
export const DMG_SCALE = 0.42;
export const MEND_FRACTION = 0.25;
export const WILT_FRACTION = 0.1;

const replace = <T,>(list: T[], i: number, v: T) => list.map((x, j) => (j === i ? v : x));
const clampStage = (n: number) => Math.max(-2, Math.min(2, n));

/** XP a win is worth: bigger for higher-level foes and bosses. */
export const xpFor = (b: Battle) => b.foes.reduce((n, f) => n + f.level * (b.boss ? 40 : b.friendly ? 26 : 22), 0);

export const CRIT_CHANCE = 0.08;

function damageOf(att: Fighter, def: Fighter, power: number, type: Fighter['type'], r: Rng): { dmg: number; crit: boolean } {
  const atkMul = 1 + 0.25 * att.atkStage, defMul = 1 + 0.2 * def.defStage;
  const crit = r() < CRIT_CHANCE;
  const base = ((power + att.atk * 0.6) * atkMul * DMG_SCALE * multiplier(type, def.type) * (0.85 + r() * 0.3) * (crit ? 1.5 : 1)) / defMul;
  return { dmg: Math.max(1, Math.round(def.guard ? base * 0.5 : base)), crit };
}

type Pair = { me: Fighter; foe: Fighter; log: string[] };

/** One fighter uses one move on another. Returns the updated pair (user = `me`, target = `foe`). */
function resolve(p: Pair, moveIndex: number, r: Rng): Pair {
  let me = p.me, foe = p.foe;
  const log = [...p.log];
  const mv = me.moves[moveIndex];
  me = { ...me, moves: me.moves.map((m, i) => (i === moveIndex ? { ...m, left: m.left - 1 } : m)) };
  switch (mv.kind) {
    case 'damage': case 'drain': case 'entangle': {
      const mult = multiplier(mv.type, foe.type);
      const { dmg: d, crit } = damageOf(me, foe, mv.power, mv.type, r);
      foe = { ...foe, hp: Math.max(0, foe.hp - d), guard: false };
      log.push(`${me.name} uses ${mv.name}! ${d} damage.${crit ? ' A critical hit!' : ''}${mult > 1 ? ' Super effective!' : mult < 1 ? ' Not very effective.' : ''}`);
      if (mv.kind === 'drain') { const heal = Math.max(1, Math.round(d / 2)); me = { ...me, hp: Math.min(me.maxHp, me.hp + heal) }; log.push(`${me.name} recovers ${heal} HP.`); }
      if (mv.kind === 'entangle' && foe.hp > 0 && r() < 0.4) { foe = { ...foe, status: { kind: 'tangle', turns: 2 } }; log.push(`${foe.name} is tangled!`); }
      break;
    }
    case 'heal': { const heal = Math.round(me.maxHp * 0.3); me = { ...me, hp: Math.min(me.maxHp, me.hp + heal) }; log.push(`${me.name} uses ${mv.name} and recovers ${heal} HP.`); break; }
    case 'weaken': foe = { ...foe, atkStage: clampStage(foe.atkStage - 1) }; log.push(`${me.name} uses ${mv.name}. ${foe.name}'s attack falls.`); break;
    case 'fortify': me = { ...me, defStage: clampStage(me.defStage + 1) }; log.push(`${me.name} uses ${mv.name}. Its defence rises.`); break;
    case 'wilt': foe = { ...foe, status: { kind: 'wilt', turns: 3 } }; log.push(`${me.name} uses ${mv.name}. ${foe.name} begins to wilt.`); break;
  }
  return { me, foe, log };
}

/** A tangled fighter may lose its turn. */
function tangled(f: Fighter, r: Rng): { f: Fighter; lost: boolean } {
  if (f.status?.kind !== 'tangle') return { f, lost: false };
  const turns = f.status.turns - 1;
  const next: Fighter = { ...f, status: turns > 0 ? { kind: 'tangle', turns } : null };
  return { f: next, lost: r() < 0.5 };
}

/** What the foe does: heal when low, use type advantage, sometimes debuff or guard. */
export function foeChoice(foe: Fighter, me: Fighter, boss: boolean, r: Rng): { k: 'move'; i: number } | { k: 'guard' } {
  const usable = foe.moves.map((m, i) => ({ m, i })).filter((x) => x.m.left > 0);
  if (usable.length === 0) return { k: 'guard' };
  const heal = usable.find((x) => x.m.kind === 'heal');
  if (heal && foe.hp < foe.maxHp * 0.3 && r() < 0.6) return { k: 'move', i: heal.i };
  const weaken = usable.find((x) => x.m.kind === 'weaken');
  if (weaken && me.atkStage >= 0 && r() < 0.2) return { k: 'move', i: weaken.i };
  const wilt = usable.find((x) => x.m.kind === 'wilt');
  if (wilt && !me.status && r() < 0.25) return { k: 'move', i: wilt.i };
  const fortify = usable.find((x) => x.m.kind === 'fortify');
  if (fortify && foe.defStage < 1 && r() < 0.15) return { k: 'move', i: fortify.i };
  if (r() < 0.08) return { k: 'guard' };
  const attacks = usable.filter((x) => x.m.kind === 'damage' || x.m.kind === 'drain' || x.m.kind === 'entangle');
  if (attacks.length === 0) return { k: 'guard' };
  const score = (m: MoveState) => m.power * multiplier(m.type, me.type) * (boss && m.power >= 30 ? 1.1 : 1);
  const best = attacks.reduce((a, b) => (score(b.m) > score(a.m) ? b : a));
  return { k: 'move', i: (r() < 0.75 ? best : attacks[Math.floor(r() * attacks.length)]).i };
}

export function act(b: Battle, a: Act, r: Rng): Battle {
  if (b.phase !== 'choose') return b;
  if (b.forced && a.k !== 'switch') return b;
  let s: Battle = { ...b, log: [] };
  const log = (t: string) => { s = { ...s, log: [...s.log, t] }; };
  const me = () => s.allies[s.active];
  const foe = () => s.foes[s.foe];
  const setMe = (f: Fighter) => { s = { ...s, allies: replace(s.allies, s.active, f) }; };
  const setFoe = (f: Fighter) => { s = { ...s, foes: replace(s.foes, s.foe, f) }; };

  // ---- player action
  let spentTurn = true;
  if (a.k === 'move') {
    const mv = me().moves[a.i];
    if (!mv) return { ...b, log: ['No such move.'] };
    if (mv.left <= 0) return { ...b, log: [`${mv.name} has no uses left.`] };
    const t = tangled(me(), r);
    setMe(t.f);
    if (t.lost) log(`${me().name} is tangled and cannot move!`);
    else { const res = resolve({ me: me(), foe: foe(), log: [] }, a.i, r); setMe(res.me); setFoe(res.foe); res.log.forEach(log); }
  } else if (a.k === 'mend') {
    if (me().mends <= 0) return { ...b, log: ['No mends left.'] };
    const heal = Math.round(me().maxHp * MEND_FRACTION);
    setMe({ ...me(), hp: Math.min(me().maxHp, me().hp + heal), mends: me().mends - 1 });
    log(`${me().name} mends ${heal} HP.`);
  } else if (a.k === 'guard') {
    setMe({ ...me(), guard: true });
    log(`${me().name} braces.`);
  } else if (a.k === 'seed') {
    if (s.seeds <= 0 || me().hp >= me().maxHp) return { ...b, log: [s.seeds <= 0 ? 'No seed packs.' : 'Already full.'] };
    const heal = Math.round(me().maxHp * 0.5);
    s = { ...s, seeds: s.seeds - 1 }; setMe({ ...me(), hp: Math.min(me().maxHp, me().hp + heal) });
    log(`Seed pack: ${me().name} recovers ${heal} HP.`);
  } else if (a.k === 'nectar') {
    if (s.nectar <= 0 || me().hp >= me().maxHp) return { ...b, log: [s.nectar <= 0 ? 'No nectar.' : 'Already full.'] };
    s = { ...s, nectar: s.nectar - 1 }; setMe({ ...me(), hp: me().maxHp });
    log(`Nectar: ${me().name} is fully restored.`);
  } else {
    if (a.to === s.active || !s.allies[a.to] || s.allies[a.to].hp <= 0) return { ...b, log: ['Cannot switch there.'] };
    spentTurn = !s.forced;
    // the plant leaving the field loses its stat changes
    s = { ...s, allies: replace(s.allies, s.active, { ...me(), atkStage: 0, defStage: 0 }), active: a.to, forced: false, participants: s.participants.includes(s.allies[a.to].uid) ? s.participants : [...s.participants, s.allies[a.to].uid] };
    log(`Go, ${me().name}!`);
  }

  const afterFoeHit = (): Battle | null => {
    if (foe().hp > 0) return null;
    log(`${foe().name} is ${s.friendly ? 'done sparring' : 'cleared'}!`);
    if (s.foe + 1 >= s.foes.length) return { ...s, phase: 'won' };
    s = { ...s, foe: s.foe + 1 };
    log(`${foe().name} steps up!`);
    return s;
  };
  const down = afterFoeHit(); if (down) return down;
  if (!spentTurn) return s;

  // ---- foe action
  const t2 = tangled(foe(), r);
  setFoe(t2.f);
  if (t2.lost) log(`${foe().name} is tangled and cannot move!`);
  else {
    const choice = foeChoice(foe(), me(), s.boss, r);
    if (choice.k === 'guard') { setFoe({ ...foe(), guard: true }); log(`${foe().name} braces.`); }
    else { const res = resolve({ me: foe(), foe: me(), log: [] }, choice.i, r); setFoe(res.me); setMe({ ...res.foe, guard: false }); res.log.forEach(log); }
  }
  if (me().hp > 0 && foe().hp <= 0) { const d2 = afterFoeHit(); if (d2) return d2; }

  // ---- end of turn: wilt damage
  for (const side of ['me', 'foe'] as const) {
    const f = side === 'me' ? me() : foe();
    if (f.status?.kind !== 'wilt' || f.hp <= 0) continue;
    const loss = Math.max(1, Math.round(f.maxHp * WILT_FRACTION));
    const turns = f.status.turns - 1;
    const upd = { ...f, hp: Math.max(0, f.hp - loss), status: turns > 0 ? ({ kind: 'wilt', turns } as const) : null };
    if (side === 'me') setMe(upd); else setFoe(upd);
    log(`${f.name} wilts for ${loss}.`);
  }
  if (foe().hp <= 0) { const d3 = afterFoeHit(); if (d3) return d3; }
  if (me().hp <= 0) {
    log(`${me().name} is too tired to go on.`);
    if (!s.allies.some((x) => x.hp > 0)) return { ...s, phase: 'lost' };
    return { ...s, forced: true };
  }
  return s;
}
