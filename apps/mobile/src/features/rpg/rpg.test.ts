import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPECIES } from '../dex/species';
import { act, foeChoice, newBattle, xpFor, type Act, type Battle } from './battle';

import { REGIONS, REGION_ORDER } from './encounter';
import { ITEMS } from './items';
import { bearing, guide, mainTarget, nextHop } from './objective';
import { decodeDuel, encodeDuel } from './duel';
import { makeSpawns, stepSpawns, type Spawn } from './spawns';
import { spotter, ENTRY_X, REGION_H, DELTA, MAPS, WALKABLE, OBSTACLE, tileKey, tileAt, walkable, type GameMap } from './maps';
import { QUESTS } from './quests';
import { rng } from './rng';
import { advance, afterBattle, choose, evalCond, newRun, type BattleCmd, type Cmd, type Cond, type Run } from './script';
import { befriend, chooseStarter, giveItem, hasType, newRpg } from './state';
import { LORE, PROLOGUE, SCENES } from './story';
import { beats, bloomLevel, fighterOf, foeOf, isBloomed, learnsetOf, maxHpOf, multiplier, typeOf } from './stats';
import type { RpgState } from './types';

const ALL_OPEN = new Set<string>();
for (const m of Object.values(MAPS)) m.tiles.forEach((row, y) => [...row].forEach((t, x) => { if (t in OBSTACLE || t === 'X') ALL_OPEN.add(tileKey(m.id, x, y)); }));

test('types: rock-paper-scissors and form mapping', () => {
  assert.equal(multiplier('ROOT', 'LEAF'), 1.5); assert.equal(multiplier('LEAF', 'BLOOM'), 1.5); assert.equal(multiplier('BLOOM', 'ROOT'), 1.5);
  assert.equal(multiplier('LEAF', 'ROOT'), 0.67); assert.equal(multiplier('ROOT', 'ROOT'), 1);
  assert.deepEqual([typeOf('liveoak'), typeOf('bluebonnet'), typeOf('bluestem')], ['ROOT', 'BLOOM', 'LEAF']);
  assert.equal(beats('ROOT'), 'LEAF');
  assert.ok(maxHpOf('liveoak', 10) > maxHpOf('liveoak', 5) + 30);
});

test('every Blight Lord and Blight plant is invasive, every native is not', () => {
  for (const id of REGION_ORDER) {
    const r = REGIONS[id];
    assert.equal(SPECIES.find((s) => s.id === r.boss.speciesId)!.status, 'invasive');
    r.blight.forEach((b) => assert.equal(SPECIES.find((s) => s.id === b)!.status, 'invasive'));
    r.natives.forEach((n) => assert.notEqual(SPECIES.find((s) => s.id === n)!.status, 'invasive'));
  }
});

test('moves: four per plant, unlocked by level, utility follows plant form', () => {
  for (const sp of SPECIES) {
    const set = learnsetOf(sp.id);
    assert.equal(set.length, 4);
    assert.deepEqual(set.map((m) => m.unlock), [1, 4, 8, 14]);
    assert.ok(set.every((m) => m.pp > 0 && m.name.length > 0));
    assert.equal(set[0].kind, 'damage'); assert.equal(set[3].kind, 'damage'); assert.ok(set[3].power > set[0].power && set[3].pp < set[0].pp);
  }
  assert.equal(learnsetOf('liveoak')[1].kind, 'fortify'); assert.equal(learnsetOf('bluebonnet')[1].kind, 'heal');
  assert.equal(learnsetOf('bluestem')[1].kind, 'weaken'); assert.equal(learnsetOf('beautyberry')[1].kind, 'wilt'); assert.equal(learnsetOf('poisonivy')[1].kind, 'entangle');
  assert.equal(fighterOf({ uid: 'x', speciesId: 'liveoak', level: 5, hp: 999 }).moves.length, 2);
  assert.equal(fighterOf({ uid: 'x', speciesId: 'liveoak', level: 8, hp: 999 }).moves.length, 3);
  assert.equal(fighterOf({ uid: 'x', speciesId: 'liveoak', level: 14, hp: 999 }).moves.length, 4);
});

test('bloom: plants bloom at a level, getting stronger', () => {
  assert.ok(bloomLevel('liveoak') < bloomLevel('beautyberry'));
  const before = maxHpOf('liveoak', bloomLevel('liveoak') - 1), after = maxHpOf('liveoak', bloomLevel('liveoak'));
  assert.ok(after > before * 1.15);
  assert.equal(fighterOf({ uid: 'x', speciesId: 'liveoak', level: bloomLevel('liveoak'), hp: 999 }).bloomed, true);
  assert.equal(isBloomed('liveoak', 5), false);
});

function mk(allySp: string[], foeSp: string[], opts: { boss?: boolean; seeds?: number; nectar?: number; level?: number } = {}): Battle {
  const allies = allySp.map((s, i) => { const f = fighterOf({ uid: `a${i}`, speciesId: s, level: opts.level ?? 6, hp: 9999 }); return { ...f, hp: f.maxHp }; });
  return newBattle(allies, foeSp.map((s) => foeOf(s, 5, !!opts.boss)), opts.seeds ?? 1, opts);
}
const moveIdx = (b: Battle, kind: string) => b.allies[b.active].moves.findIndex((m) => m.kind === kind);

test('battle: damage, type advantage, PP, mend, guard, nectar', () => {
  const r = rng(1);
  let b = mk(['bluebonnet'], ['johnsongrass']);
  const lo = act(b, { k: 'move', i: 0 }, r);
  assert.ok(lo.foes[0].hp < b.foes[0].hp); assert.ok(lo.log.join(' ').includes('Not very effective'));
  assert.equal(lo.allies[0].moves[0].left, lo.allies[0].moves[0].pp - 1);
  b = mk(['liveoak'], ['johnsongrass']);
  const hi = act(b, { k: 'move', i: 0 }, rng(1));
  assert.ok(hi.log.join(' ').includes('Super effective')); assert.ok(b.foes[0].hp - hi.foes[0].hp > b.foes[0].hp - lo.foes[0].hp);
  // PP runs out
  let empty = { ...b, allies: [{ ...b.allies[0], moves: b.allies[0].moves.map((m, i) => (i === 0 ? { ...m, left: 0 } : m)) }] };
  assert.ok(act(empty, { k: 'move', i: 0 }, r).log[0].includes('no uses left'));
  // mend heals and is limited to 2
  let m = { ...b, allies: [{ ...b.allies[0], hp: 10 }] };
  for (let i = 0; i < 2; i++) m = act(m, { k: 'mend' }, rng(2 + i));
  assert.equal(m.allies[0].mends, 0); assert.equal(act({ ...m, allies: [{ ...m.allies[0], hp: 5 }] }, { k: 'mend' }, rng(9)).log[0], 'No mends left.');
  const g = act(b, { k: 'guard' }, () => 0.5), noGuard = act(b, { k: 'move', i: 0 }, () => 0.5);
  assert.ok(g.allies[0].hp >= noGuard.allies[0].hp);
  let n = mk(['liveoak'], ['tallow'], { nectar: 1 }); n = { ...n, allies: [{ ...n.allies[0], hp: 3 }] };
  const healed = act(n, { k: 'nectar' }, () => 0.99);
  assert.equal(healed.nectar, 0); assert.ok(healed.allies[0].hp > 3); assert.equal(act(healed, { k: 'nectar' }, rng(1)).log[0], 'No nectar.');
});

test('battle: utility moves heal, weaken, fortify, wilt and entangle', () => {
  const lvl = { level: 14 };
  const heal = mk(['bluebonnet'], ['tallow'], lvl);
  const hurt = { ...heal, allies: [{ ...heal.allies[0], hp: 10 }] };
  assert.ok(act(hurt, { k: 'move', i: moveIdx(hurt, 'heal') }, () => 0.99).allies[0].hp > 10);
  const weak = mk(['bluestem'], ['tallow'], lvl);
  assert.equal(act(weak, { k: 'move', i: moveIdx(weak, 'weaken') }, () => 0.99).foes[0].atkStage, -1);
  const fort = mk(['liveoak'], ['tallow'], lvl);
  assert.equal(act(fort, { k: 'move', i: moveIdx(fort, 'fortify') }, () => 0.99).allies[0].defStage, 1);
  const wilt = mk(['beautyberry'], ['tallow'], lvl);
  const w1 = act(wilt, { k: 'move', i: moveIdx(wilt, 'wilt') }, () => 0.99);
  assert.equal(w1.foes[0].status?.kind, 'wilt'); assert.ok(w1.log.join(' ').includes('wilts'));
  assert.ok(w1.foes[0].hp < wilt.foes[0].hp);
  const tang = mk(['poisonivy'], ['tallow'], lvl);
  const t1 = act(tang, { k: 'move', i: moveIdx(tang, 'entangle') }, () => 0.1);
  assert.equal(t1.foes[0].status?.kind, 'tangle' );
  // stat stages change damage; stages clamp
  const a = mk(['liveoak'], ['johnsongrass'], lvl);
  const boosted = { ...a, allies: [{ ...a.allies[0], defStage: 2 }] };
  assert.ok(act(boosted, { k: 'guard' }, () => 0.5).allies[0].hp >= act(a, { k: 'guard' }, () => 0.5).allies[0].hp);
  let spam = weak; for (let i = 0; i < 5; i++) spam = act({ ...spam, foes: [{ ...spam.foes[0], hp: 9999, maxHp: 9999 }] }, { k: 'move', i: moveIdx(weak, 'weaken') }, () => 0.99);
  assert.equal(spam.foes[0].atkStage, -2);
});

test('battle: win, lose, forced switch, seed packs, critical hits', () => {
  const r = rng(7);
  let b = mk(['liveoak'], ['johnsongrass']);
  b = { ...b, foes: [{ ...b.foes[0], hp: 1 }] };
  b = act(b, { k: 'move', i: 0 }, r);
  assert.equal(b.phase, 'won'); assert.ok(xpFor(b) > 0);
  let t = mk(['bluebonnet', 'liveoak'], ['tallow']);
  t = { ...t, allies: [{ ...t.allies[0], hp: 1 }, t.allies[1]] };
  t = act(t, { k: 'guard' }, () => 0.99);
  assert.equal(t.forced, true); assert.equal(act(t, { k: 'move', i: 0 }, r).forced, true);
  t = act(t, { k: 'switch', to: 1 }, r);
  assert.equal(t.active, 1); assert.equal(t.forced, false); assert.equal(t.participants.length, 2);
  let l = mk(['bluebonnet'], ['tallow'], { boss: true });
  l = { ...l, allies: [{ ...l.allies[0], hp: 1 }] };
  assert.equal(act(l, { k: 'guard' }, () => 0.99).phase, 'lost');
  let s = mk(['liveoak'], ['tallow']); s = { ...s, allies: [{ ...s.allies[0], hp: 5 }] };
  s = act(s, { k: 'seed' }, r);
  assert.equal(s.seeds, 0); assert.equal(act(s, { k: 'seed' }, r).log[0], 'No seed packs.');
  const crit = act(mk(['liveoak'], ['johnsongrass']), { k: 'move', i: 0 }, () => 0.01);
  assert.ok(crit.log.join(' ').includes('critical'));
});

test('foe AI: heals when low, prefers type advantage, uses all its moves over time', () => {
  const foe = fighterOf({ uid: 'f', speciesId: 'bluebonnet', level: 14, hp: 999 });
  const me = fighterOf({ uid: 'm', speciesId: 'liveoak', level: 14, hp: 999 });
  const low = { ...foe, hp: 5 };
  const healIdx = foe.moves.findIndex((m) => m.kind === 'heal');
  assert.deepEqual(foeChoice(low, me, false, () => 0.1), { k: 'move', i: healIdx });
  const picks = new Set<number>();
  const r = rng(4);
  for (let i = 0; i < 200; i++) { const c = foeChoice(foe, me, false, r); if (c.k === 'move') picks.add(c.i); }
  assert.ok(picks.size >= 3);
  const rooty = fighterOf({ uid: 'r', speciesId: 'liveoak', level: 14, hp: 999 }), target = fighterOf({ uid: 'l', speciesId: 'bluestem', level: 14, hp: 999 });
  let strikes = 0;
  const r2 = rng(5);
  for (let i = 0; i < 100; i++) { const c = foeChoice(rooty, target, false, r2); if (c.k === 'move' && rooty.moves[c.i].type === 'ROOT' && rooty.moves[c.i].kind === 'damage') strikes++; }
  assert.ok(strikes > 40);
});

test('boss has a bigger health pool than a normal foe; difficulty shifts level and health', () => {
  assert.ok(foeOf('tallow', 10, true).maxHp > foeOf('tallow', 10, false).maxHp * 1.7);
  assert.ok(foeOf('tallow', 10, false, 'a', 'hard').level > foeOf('tallow', 10, false, 'a', 'normal').level);
  assert.ok(foeOf('tallow', 10, false, 'a', 'easy').maxHp < foeOf('tallow', 10, false, 'a', 'normal').maxHp);
  assert.equal(foeOf('tallow', 10, false, 'a', 'normal').level, 10);
});

// ---- balance: a greedy player should find the story fair, not free, not impossible
function greedy(b: Battle): Act {
  const me = b.allies[b.active], foe = b.foes[b.foe];
  if (b.forced) return { k: 'switch', to: b.allies.findIndex((a, k) => a.hp > 0 && k !== b.active) };
  const better = b.allies.findIndex((a, k) => a.hp > 0 && k !== b.active && multiplier(a.type, foe.type) > multiplier(me.type, foe.type));
  if (better >= 0 && me.hp > me.maxHp * 0.5 && multiplier(me.type, foe.type) < 1) return { k: 'switch', to: better };
  if (me.hp < me.maxHp * 0.3 && b.nectar > 0) return { k: 'nectar' };
  if (me.hp < me.maxHp * 0.4 && me.mends > 0) return { k: 'mend' };
  if (me.hp < me.maxHp * 0.3 && b.seeds > 0) return { k: 'seed' };
  let best = -1, bi = -1;
  me.moves.forEach((m, i) => {
    if (m.left <= 0) return;
    let sc = 0;
    if (m.kind === 'damage' || m.kind === 'drain' || m.kind === 'entangle') sc = m.power * multiplier(m.type, foe.type) + (m.kind === 'drain' ? 6 : 0);
    else if (m.kind === 'weaken' && foe.atkStage >= 0) sc = 20; else if (m.kind === 'fortify' && me.defStage < 1) sc = 16; else if (m.kind === 'wilt' && !foe.status) sc = 18; else if (m.kind === 'heal' && me.hp < me.maxHp * 0.6) sc = 25;
    if (sc > best) { best = sc; bi = i; }
  });
  return bi >= 0 ? { k: 'move', i: bi } : { k: 'guard' };
}
function winRate(level: number, foes: [string, number][], boss: boolean, difficulty: 'easy' | 'normal' | 'hard' = 'normal', n = 100): number {
  let wins = 0;
  for (let seed = 1; seed <= n; seed++) {
    const r = rng(seed);
    const allies = ['liveoak', 'bluebonnet', 'bluestem'].map((id, i) => { const f = fighterOf({ uid: `a${i}`, speciesId: id, level, hp: 9999 }); return { ...f, hp: f.maxHp }; });
    let b = newBattle(allies, foes.map(([id, lv], i) => foeOf(id, lv, !boss ? 'normal' : i === 0 ? 'boss' : 'elite', `f${i}`, difficulty)), 2, { boss, nectar: 2 });
    for (let t = 0; t < 400 && b.phase === 'choose'; t++) b = act(b, greedy(b), r);
    if (b.phase === 'won') wins++;
  }
  return wins / n;
}

const FIGHTS: Record<string, [string, number][]> = {
  prairie: [['johnsongrass', 11], ['honeysuckle', 9]],
  timbers: [['privet', 15], ['chinaberry', 12]],
  creek: [['tallow', 19], ['arundo', 16]],
  prime: [['tallow', 23], ['privet', 21], ['bradford', 19]],
  heart: [['tallow', 28], ['privet', 26], ['johnsongrass', 26]],
};

test('balance: each Blight Lord asks for about four more levels than the last, and rewards preparation', () => {
  const lead = (k: string) => FIGHTS[k][0][1];
  const expect: [string, number, number, number][] = [['prairie', 7, 12, 14], ['timbers', 11, 16, 18], ['creek', 15, 20, 22], ['prime', 19, 25, 27], ['heart', 24, 30, 33]];
  for (const [k, low, mid, high] of expect) {
    assert.ok(winRate(low, FIGHTS[k], true) < 0.08, `${k}: L${low} should lose`);
    assert.ok(winRate(mid, FIGHTS[k], true) > 0.8, `${k}: L${mid} should usually win`);
    assert.ok(winRate(high, FIGHTS[k], true) > 0.95, `${k}: L${high} should win`);
  }
  assert.ok(lead('prairie') < lead('timbers') && lead('timbers') < lead('creek') && lead('creek') < lead('prime') && lead('prime') < lead('heart'));
  assert.ok(winRate(11, FIGHTS.prairie, true, 'hard') < 0.1); // hard mode asks for more
  assert.ok(winRate(11, FIGHTS.prairie, true, 'easy') > winRate(11, FIGHTS.prairie, true, 'normal'));
});

test('balance: wild Blight is a fair fight for an equal-level lead but costs resources over several battles', () => {
  const r = rng(3);
  let b = newBattle(['liveoak'].map((id) => { const f = fighterOf({ uid: 'a', speciesId: id, level: 8, hp: 9999 }); return { ...f, hp: f.maxHp }; }), [foeOf('privet', 8)], 0, {});
  for (let t = 0; t < 100 && b.phase === 'choose'; t++) b = act(b, greedy(b), r);
  assert.equal(b.phase, 'won');
  assert.ok(b.allies[0].hp < b.allies[0].maxHp, 'a single wild fight still costs some health');
  assert.ok(b.allies[0].moves.some((m) => m.left < m.pp), 'and some PP');
});

// ---------------------------------------------------------------- script engine

test('script: conditions', () => {
  let s = chooseStarter(newRpg(), 'liveoak');
  s = { ...s, flags: { a: true }, quests: { q: 'active' }, items: { nectar: 2 }, blight: { prairie: 3 } };
  const t = (c: Cond) => evalCond(c, s);
  assert.deepEqual([t({ flag: 'a' }), t({ flag: 'b' }), t({ not: 'b' }), t({ not: 'a' })], [true, false, true, false]);
  assert.deepEqual([t({ all: [{ flag: 'a' }, { not: 'b' }] }), t({ any: [{ flag: 'b' }, { flag: 'a' }] }), t({ all: [{ flag: 'a' }, { flag: 'b' }] })], [true, true, false]);
  assert.deepEqual([t({ item: 'nectar', n: 2 }), t({ item: 'nectar', n: 3 }), t({ item: 'pouch' })], [true, false, false]);
  assert.deepEqual([t({ quest: 'q', is: 'active' }), t({ quest: 'q', is: 'done' }), t({ quest: 'z', is: 'none' })], [true, false, true]);
  assert.deepEqual([t({ blight: 'prairie', min: 3 }), t({ blight: 'prairie', min: 4 })], [true, false]);
  assert.deepEqual([t({ hasType: 'ROOT' }), t({ hasType: 'LEAF' }), t({ owns: 'liveoak' }), t({ wildflowers: 1 })], [true, false, true, false]);
  assert.equal(evalCond(undefined, s), true);
});

function drain(run: Run, s: RpgState, pick = 0, won = true) {
  const steps: string[] = [];
  let guard = 0;
  for (;;) {
    if (++guard > 500) throw new Error('script did not terminate');
    const r = advance(run, s); run = r.run; s = r.s;
    const st = r.step;
    if (st.t === 'done') break;
    steps.push(st.t === 'say' ? `${st.who}:${st.text}` : st.t);
    if (st.t === 'choice') run = choose(run, pick);
    if (st.t === 'battle') run = afterBattle(run, won);
  }
  return { s, steps };
}

test('script: state commands, notes, branching, choices and battle branches', () => {
  let s = chooseStarter(newRpg(), 'liveoak');
  const win: Cmd[] = [{ c: 'set', flag: 'won' }];
  const lose: Cmd[] = [{ c: 'set', flag: 'lost' }];
  const bat: BattleCmd = { c: 'battle', name: 'X', foes: [{ speciesId: 'tallow', level: 5 }], win, lose };
  const script: Cmd[] = [
    { c: 'say', who: 'A', text: 'hi' }, { c: 'give', item: 'nectar', n: 2 }, { c: 'dew', n: 10 }, { c: 'quest', id: 'pouch', is: 'active' }, { c: 'quest', id: 'pouch', is: 'active' },
    { c: 'if', cond: { flag: 'nope' }, then: [{ c: 'set', flag: 'wrong' }], else: [{ c: 'set', flag: 'right' }] },
    { c: 'choice', prompt: '?', options: [{ label: 'one', then: [{ c: 'set', flag: 'one' }] }, { label: 'two', then: [{ c: 'set', flag: 'two' }] }] },
    bat, { c: 'ensureTypes' }, { c: 'join', speciesId: 'pecan', level: 5 }, { c: 'restore', region: 'prairie' }, { c: 'restore', region: 'prairie' },
  ];
  const a = drain(newRun(script), s, 1, true);
  assert.equal(a.s.items.nectar, 2); assert.equal(a.s.dew, 10); assert.equal(a.s.quests.pouch, 'active');
  assert.deepEqual([a.s.flags.right, a.s.flags.wrong, a.s.flags.two, a.s.flags.one, a.s.flags.won, a.s.flags.lost], [true, undefined, true, undefined, true, undefined]);
  assert.ok(a.steps.includes('A:hi') && a.steps.includes('choice') && a.steps.includes('battle'));
  assert.equal(a.steps.filter((x) => x.includes('New quest')).length, 1); // second activation is silent
  assert.equal(a.steps.filter((x) => x.includes('is restored')).length, 1);
  assert.ok(a.s.restored.includes('prairie')); assert.ok(a.s.roster.some((c) => c.speciesId === 'pecan'));
  const b = drain(newRun(script), s, 0, false);
  assert.deepEqual([b.s.flags.lost, b.s.flags.won, b.s.flags.one], [true, undefined, true]);
});

// ---------------------------------------------------------------- maps

function reachableFrom(m: GameMap, blocked: Set<string>) {
  const seen = new Set<string>([`${m.spawn.x},${m.spawn.y}`]); const q = [m.spawn];
  while (q.length) { const c = q.shift()!; for (const [dx, dy] of Object.values(DELTA)) { const nx = c.x + dx, ny = c.y + dy, k = `${nx},${ny}`; if (!seen.has(k) && walkable(m, nx, ny, ALL_OPEN) && !blocked.has(k)) { seen.add(k); q.push({ x: nx, y: ny }); } } }
  return seen;
}
const touches = (seen: Set<string>, x: number, y: number) => seen.has(`${x},${y}`) || Object.values(DELTA).some(([dx, dy]) => seen.has(`${x + dx},${y + dy}`));

test('maps: rectangular, valid spawn, everything reachable once obstacles are cleared, exits and doors line up', () => {
  assert.deepEqual(Object.keys(MAPS).sort(), ['barn', 'creek', 'hall', 'hollow', 'library', 'nursery', 'prairie', 'seedhaven', 'timbers', 'town', 'vault']);
  for (const m of Object.values(MAPS)) {
    assert.equal(m.tiles.length, m.h);
    m.tiles.forEach((row) => assert.equal(row.length, m.w, `${m.id} row width`));
    assert.ok(walkable(m, m.spawn.x, m.spawn.y, ALL_OPEN), `${m.id} spawn`);
    // characters with a `visible` condition step aside later (checkpoint crew), so they do not block for good
    const blocked = new Set(m.entities.filter((e) => !e.visible).map((e) => `${e.x},${e.y}`));
    const seen = reachableFrom(m, blocked);
    for (const e of m.entities) { assert.ok(WALKABLE.has(m.tiles[e.y][e.x]) || m.tiles[e.y][e.x] === '=', `${m.id} entity ${e.id} tile`); assert.ok(touches(seen, e.x, e.y), `${m.id} entity ${e.id} reachable`); assert.ok(e.scenes.length > 0, `${m.id} entity ${e.id} has scenes`); }
    for (const i of m.interact) { assert.ok(touches(seen, i.x, i.y), `${m.id} interact ${i.x},${i.y} reachable`); assert.ok(i.scenes.length > 0, `${m.id} interact ${i.x},${i.y} scenes`); assert.ok(!WALKABLE.has(m.tiles[i.y][i.x]) || m.tiles[i.y][i.x] === 'X' || m.tiles[i.y][i.x] === 'd', `${m.id} interact tile is a prop`); }
    for (const x of m.exits) {
      assert.ok(['E', 'd', 'X'].includes(m.tiles[x.y][x.x]), `${m.id} exit tile ${x.x},${x.y}`);
      assert.ok(touches(seen, x.x, x.y), `${m.id} exit ${x.x},${x.y} reachable`);
      const to = MAPS[x.to]; assert.ok(to, `${m.id} -> ${x.to}`); assert.ok(walkable(to, x.tx, x.ty, ALL_OPEN), `${m.id} -> ${x.to} landing ${x.tx},${x.ty}`);
    }
    for (const t of m.triggers) assert.ok(touches(seen, t.x, t.y), `${m.id} trigger`);
    const doors = m.tiles.join('').split('').filter((c) => c === 'E' || c === 'd').length;
    assert.ok(doors <= m.exits.length + 1, `${m.id} unexplained doors`);
  }
});

test('maps: obstacles and chests behave', () => {
  const m = MAPS.prairie;
  const boulders: [number, number][] = [];
  m.tiles.forEach((row, y) => [...row].forEach((t, x) => { if (t === 'b') boulders.push([x, y]); }));
  assert.ok(boulders.length >= 2);
  const [bx, by] = boulders[0];
  assert.equal(walkable(m, bx, by, new Set()), false);
  assert.equal(walkable(m, bx, by, new Set([tileKey('prairie', bx, by)])), true);
  assert.equal(tileAt(MAPS.vault, 10, 6, new Set()), 'X');
  assert.equal(tileAt(MAPS.vault, 10, 6, new Set([tileKey('vault', 10, 6)])), 'd');
  assert.equal(tileAt(MAPS.vault, 19, 12, new Set([tileKey('vault', 19, 12)])), 'c');
  assert.ok(MAPS.creek.tiles.join('').includes('w'));
  assert.ok(MAPS.timbers.tiles.join('').includes('v') && MAPS.timbers.tiles.join('').includes('b'));
});

test('maps: each habitat has tall grass, trainers and a boss or a door to one', () => {
  for (const id of REGION_ORDER) {
    const m = MAPS[id];
    assert.ok(m.tiles.join('').split('').filter((c) => c === ',').length >= 25, `${id} tall grass`);
    assert.ok(m.entities.filter((e) => e.kind === 'trainer').length >= 2);
  }
  assert.ok(MAPS.prairie.entities.some((e) => e.kind === 'boss'));
  assert.ok(MAPS.hollow.entities.some((e) => e.kind === 'boss') && MAPS.vault.entities.some((e) => e.kind === 'boss'));
  assert.ok(MAPS.timbers.exits.some((e) => e.to === 'hollow') && MAPS.town.exits.some((e) => e.to === 'nursery'));
});

// ---------------------------------------------------------------- story integrity

function allCmds(list: Cmd[], out: Cmd[] = []): Cmd[] {
  for (const c of list) {
    out.push(c);
    if (c.c === 'if') { allCmds(c.then, out); allCmds(c.else ?? [], out); }
    if (c.c === 'choice') c.options.forEach((o) => allCmds(o.then, out));
    if (c.c === 'battle') { allCmds(c.win ?? [], out); allCmds(c.lose ?? [], out); }
  }
  return out;
}
function allConds(c: Cond | undefined, out: Cond[] = []): Cond[] { if (!c) return out; out.push(c); if ('all' in c) c.all.forEach((x) => allConds(x, out)); if ('any' in c) c.any.forEach((x) => allConds(x, out)); return out; }

test('story: every referenced species, item, quest, map, flag and scene exists', () => {
  const scripts: Cmd[] = [...PROLOGUE];
  const conds: Cond[] = [];
  Object.values(SCENES).forEach((list) => list.forEach((sc) => { scripts.push(...sc.run); allConds(sc.when, conds); }));
  for (const m of Object.values(MAPS)) {
    m.entities.forEach((e) => e.scenes.forEach((sc) => { scripts.push(...sc.run); allConds(sc.when, conds); allConds(e.visible, conds); }));
    m.interact.forEach((i) => i.scenes.forEach((sc) => { scripts.push(...sc.run); allConds(sc.when, conds); }));
    m.exits.forEach((e) => { scripts.push(...(e.deny ?? [])); allConds(e.when, conds); });
    m.onEnter.forEach((o) => { scripts.push(...o.run); allConds(o.when, conds); });
  }
  const cmds = allCmds(scripts);
  const set = new Set<string>();
  const generated = (f: string) => f.startsWith('tr:') || f.startsWith('enter:') || f.startsWith('trg:') || /^note\d$/.test(f);
  for (const c of cmds) {
    if (c.c === 'set') set.add(c.flag);
    if (c.c === 'battle' || c.c === 'join') (c.c === 'battle' ? c.foes.map((f) => f.speciesId) : [c.speciesId]).forEach((id) => assert.ok(SPECIES.some((s) => s.id === id), `species ${id}`));
    if (c.c === 'give' || c.c === 'take') assert.ok(c.item in ITEMS, `item ${c.item}`);
    if (c.c === 'quest') assert.ok(c.id in QUESTS, `quest ${c.id}`);
    if (c.c === 'warp') { const m = MAPS[c.map]; assert.ok(m, `warp map ${c.map}`); assert.ok(walkable(m, c.x, c.y, ALL_OPEN), `warp landing ${c.map} ${c.x},${c.y}`); }
    if (c.c === 'restore') assert.ok(c.region in REGIONS);
    if (c.c === 'shop') c.stock.forEach((s) => assert.ok(s.item in ITEMS && s.price > 0));
    if (c.c === 'choice') assert.ok(c.options.length >= 2);
    if (c.c === 'say') assert.ok(c.text.length > 0 && c.text.length <= 80, `line too long: ${c.text}`);
  }
  for (const c of conds) {
    if ('flag' in c) assert.ok(set.has(c.flag) || generated(c.flag), `flag read but never set: ${c.flag}`);
    if ('not' in c) assert.ok(set.has(c.not) || generated(c.not), `flag read but never set: ${c.not}`);
    if ('item' in c) assert.ok(c.item in ITEMS);
    if ('quest' in c) assert.ok(c.quest in QUESTS);
  }
  for (const q of Object.values(QUESTS)) q.objectives.forEach((o) => allConds(o.when).forEach((c) => { if ('not' in c) assert.ok(set.has(c.not), `objective flag ${c.not}`); }));
});

// ---------------------------------------------------------------- full playthrough (headless)

/** Talk to a scene list the way the game does: first matching scene runs to the end. Choices pick the first option, battles are won. */
function play(scenes: { when?: Cond; run: Cmd[] }[], s: RpgState, pick = 0): { s: RpgState; steps: string[] } {
  const sc = scenes.find((x) => evalCond(x.when, s));
  if (!sc) throw new Error('no scene matches');
  return drain(newRun(sc.run), s, pick, true);
}
const ent = (map: string, id: string) => MAPS[map].entities.find((e) => e.id === id)!;
const at = (map: string, x: number, y: number) => MAPS[map].interact.find((i) => i.x === x && i.y === y)!;
const chestOf = (map: string, id: string) => MAPS[map].interact.find((i) => i.scenes === SCENES[id])!;

test('story: the whole game can be completed from the first scene to the epilogue', () => {
  let s = chooseStarter(newRpg(), 'liveoak');
  // prologue
  s = drain(newRun(PROLOGUE), s).s;
  assert.ok(s.flags.prologue_done && s.quests.vault === 'active' && hasType(s, 'LEAF') && hasType(s, 'BLOOM'));
  const step = (scenes: { when?: Cond; run: Cmd[] }[], pick = 0) => { const r = play(scenes, s, pick); s = r.s; return r.steps; };

  // hub NPCs and shop work
  assert.ok(step(ent('seedhaven', 'dewey').scenes).includes('shop'));
  step(ent('seedhaven', 'pip').scenes); step(ent('seedhaven', 'elder'.replace('elder', 'villager1')).scenes);
  // library side quest
  step(ent('library', 'fern').scenes, 0); assert.equal(s.quests.flowers, 'active');

  // chapter 1: prairie
  step(MAPS.prairie.onEnter[0] ? [{ run: MAPS.prairie.onEnter[0].run }] : []);
  step(ent('prairie', 'prairie-guide').scenes); assert.equal(s.quests.pouch, 'active');
  step(chestOf('prairie', 'chest_pouch').scenes); assert.ok(s.items.pouch === 1);
  step(ent('prairie', 'prairie-guide').scenes); assert.equal(s.quests.pouch, 'done');
  step(MAPS.seedhaven.triggers.map((t) => ({ when: t.when, run: t.run })));
  assert.ok(s.flags.bram_intro);
  assert.ok(!step(ent('prairie', 'prairie-boss').scenes).includes('battle')); // sprinklers still feed it
  step(ent('prairie', 'prairie-grunt-0').scenes); step(ent('prairie', 'prairie-grunt-1').scenes);
  assert.equal(s.quests.checkpoint, 'active');
  step([{ run: MAPS.barn.onEnter[0].run }]);
  assert.ok(!step(at('barn', 6, 1).scenes).includes('battle') && !s.flags.pump_off); // Thorn first
  step(ent('barn', 'barn-grunt-0').scenes); step(ent('barn', 'barn-grunt-1').scenes); step(ent('barn', 'barn-foreman').scenes);
  const nectar = s.items.nectar ?? 0; step(at('barn', 1, 2).scenes); assert.equal(s.items.nectar, nectar + 3);
  step(at('barn', 6, 1).scenes);
  assert.ok(s.flags.pump_off && (s.quests.checkpoint as string) === 'done');
  assert.ok(!step(ent('prairie', 'prairie-boss').scenes).includes('battle')); // still needs 4 Blight
  s = { ...s, blight: { ...s.blight, prairie: 4 } };
  step(ent('prairie', 'prairie-boss').scenes);
  assert.ok(s.flags.seed1 && s.flags.ch1_done && s.restored.includes('prairie') && s.items.seed_bluebonnet === 1);

  // chapter 2: timbers + hollow
  step(chestOf('hollow', 'chest_crate').scenes); step(ent('hollow', 'birch').scenes);
  s = { ...s, blight: { ...s.blight, timbers: 4 } };
  step(ent('hollow', 'timbers-boss').scenes);
  assert.ok(s.flags.seed2 && s.flags.ch2_done && s.items.seed_redbud === 1);

  // chapter 3: creek
  step(ent('creek', 'creek-guide').scenes); assert.equal(s.quests.lily, 'active');
  step(chestOf('creek', 'chest_creek').scenes);
  s = { ...s, blight: { ...s.blight, creek: 4 } };
  step(ent('creek', 'creek-guide').scenes); assert.equal(s.quests.lily, 'done');
  step(ent('creek', 'juniper_creek').scenes);
  step(ent('creek', 'creek-boss').scenes);
  assert.ok(s.flags.seed3 && s.flags.ch3_done && s.items.seed_buroak === 1);

  // chapter 4: town + nursery
  step(ent('town', 'town-guide').scenes); assert.equal(s.quests.weeds, 'active');
  s = { ...s, blight: { ...s.blight, town: 3 } };
  step(ent('town', 'town-guide').scenes); assert.ok(s.items.nurserykey === 1 && s.quests.weeds === 'done');
  step([{ run: MAPS.nursery.onEnter[0].run }]);
  assert.ok(s.flags.seed4 && s.flags.ch4_done && s.flags.nursery_done && s.items.seed_liveoak === 1 && s.restored.length === 4);
  step(ent('nursery', 'mayor2').scenes);

  // seed ceremony and the vault
  step(ent('hall', 'elder').scenes);
  assert.ok(s.flags.vault_open);
  step(at('hall', 6, 0).scenes);
  step([{ run: MAPS.vault.onEnter[0].run }]);
  for (const x of [7, 9, 12, 14]) step(at('vault', x, 8).scenes);
  assert.ok(s.flags.altar_ready && [1, 2, 3, 4].every((n) => s.flags[`placed_${n}`]));
  step(at('vault', 10, 6).scenes);
  step(ent('vault', 'heart').scenes);

  assert.ok(s.flags.heart_down && s.finished && s.quests.vault === 'done');
  assert.equal(s.saved.length, 4);
  assert.deepEqual(s.saved.sort(), ['bluebonnet', 'buroak', 'liveoak', 'redbud']);
  assert.ok(s.dew >= 500);
});

test('story: gates open only when earlier chapters are done', () => {
  const gate = (to: string) => MAPS.seedhaven.exits.find((e) => e.to === to)!;
  const s0 = chooseStarter(newRpg(), 'liveoak');
  assert.equal(evalCond(gate('prairie').when, s0), false);
  assert.equal(evalCond(gate('prairie').when, { ...s0, flags: { prologue_done: true as const } }), true);
  assert.equal(evalCond(gate('timbers').when, { ...s0, flags: { prologue_done: true as const } }), false);
  assert.equal(evalCond(gate('timbers').when, { ...s0, flags: { ch1_done: true } }), true);
  assert.equal(evalCond(gate('creek').when, { ...s0, flags: { ch2_done: true } }), true);
  assert.equal(evalCond(gate('town').when, { ...s0, flags: { ch3_done: true } }), true);
  assert.equal(evalCond(MAPS.town.exits.find((e) => e.to === 'nursery')!.when, s0), false);
  assert.equal(evalCond(MAPS.town.exits.find((e) => e.to === 'nursery')!.when, giveItem(s0, 'nurserykey')), true);
});

// ---------------------------------------------------------------- stage 3: visible world

test('spawns: visible natives and Blight sit on open ground, never on props, and refresh by epoch', () => {
  for (const id of REGION_ORDER) {
    const m = MAPS[id], reg = REGIONS[id];
    const a = makeSpawns(m, reg, new Set(), 1), b = makeSpawns(m, reg, new Set(), 1), c = makeSpawns(m, reg, new Set(), 2);
    assert.deepEqual(a, b);
    assert.notDeepEqual(a, c);
    assert.ok(a.filter((x) => x.kind === 'native').length >= 7 && a.filter((x) => x.kind === 'blight').length >= 3, `${id} spawn count`);
    const props = new Set([...m.entities, ...m.pickups, ...m.interact, ...m.exits].map((e) => `${e.x},${e.y}`));
    for (const sp of a) {
      assert.ok(WALKABLE.has(m.tiles[sp.y][sp.x]), `${id} spawn tile`);
      assert.ok(!props.has(`${sp.x},${sp.y}`), `${id} spawn on prop`);
      assert.ok((sp.kind === 'native' ? reg.natives : reg.blight).includes(sp.speciesId));
    }
    assert.equal(new Set(a.map((x) => `${x.x},${x.y}`)).size, a.length);
  }
  assert.deepEqual(makeSpawns(MAPS.hollow, REGIONS.timbers, new Set(), 1), []);
});

test('pickups: placed on open ground, each habitat has one journal page, all reachable', () => {
  for (const id of REGION_ORDER) {
    const m = MAPS[id];
    assert.ok(m.pickups.length >= 8, `${id} pickups`);
    assert.equal(m.pickups.filter((p) => p.kind === 'lore').length, 1);
    const seen = reachableFrom(m, new Set(m.entities.filter((e) => !e.visible).map((e) => `${e.x},${e.y}`)));
    for (const p of m.pickups) { assert.ok(WALKABLE.has(m.tiles[p.y][p.x])); assert.ok(seen.has(`${p.x},${p.y}`) || touches(seen, p.x, p.y), `${id} pickup ${p.id} reachable`); }
    assert.ok(LORE[m.pickups.find((p) => p.kind === 'lore')!.note!]);
  }
});

test('objective: points at the next goal and routes through exits', () => {
  const s0 = chooseStarter(newRpg(), 'bluebonnet', 'normal');
  assert.equal(mainTarget(s0), null);
  const s1 = { ...s0, flags: { prologue_done: true as const } };
  assert.equal(mainTarget(s1)?.map, 'prairie');
  assert.deepEqual(nextHop('seedhaven', 'prairie'), { x: 12, y: 19 });
  assert.ok(nextHop('seedhaven', 'hollow'));
  assert.equal(nextHop('prairie', 'prairie'), null);
  const g = guide(s1, { map: 'seedhaven', x: 12, y: 12 });
  assert.ok(g && !g.local && g.dist === 7);
  const far = guide(s1, { map: 'prairie', x: ENTRY_X, y: REGION_H - 2 });
  assert.ok(far && far.local);
  assert.equal(guide({ ...s1, flags: { ...s1.flags, heart_down: true } }, { map: 'seedhaven', x: 1, y: 1 }), null);
  assert.equal(bearing(0, 0, 5, 0).glyph.length > 0, true);
});

test('quests: wildflower progress counts real wildflowers only', () => {
  let s = chooseStarter(newRpg(), 'bluebonnet', 'normal');
  assert.match(QUESTS.flowers.progress!(s), /Wildflowers: 1\/3/);
  s = befriend(s, 'pecan', 5, 1).state;
  assert.match(QUESTS.flowers.progress!(s), /1\/3/);
  s = befriend(s, 'firewheel', 5, 2).state;
  assert.match(QUESTS.flowers.progress!(s), /2\/3/);
});

test('living world: Blight hunts and ambushes, natives shy away, nothing leaves home range or walls', () => {
  const m = MAPS.prairie, base = { map: m, opened: new Set<string>(), blocked: () => false };
  const blight = { id: 'b', x: 10, y: 20, kind: 'blight' as const, speciesId: 'johnsongrass', level: 5, hx: 10, hy: 20 };
  const native = { id: 'n', x: 14, y: 20, kind: 'native' as const, speciesId: 'bluebonnet', level: 5, hx: 14, hy: 20 };
  const player = { x: 12, y: 20 };
  let list: Spawn[] = [blight, native], hit = false;
  for (let i = 0; i < 12 && !hit; i++) { const r = stepSpawns(list, { ...base, player, r: () => 0.1 }, walkable); list = r.list; hit = !!r.ambusher; }
  assert.ok(hit, 'blight reaches the player');
  const far = stepSpawns([native], { ...base, player: { x: 13, y: 20 }, r: () => 0.1 }, walkable).list[0];
  assert.ok(Math.abs(far.x - 13) + Math.abs(far.y - 20) >= 2, 'native flees');
  const rr = rng(7); let w: Spawn[] = [native];
  for (let i = 0; i < 200; i++) { w = stepSpawns(w, { ...base, player: { x: 1, y: 38 }, r: rr }, walkable).list; assert.ok(WALKABLE.has(m.tiles[w[0].y][w[0].x])); assert.ok(Math.abs(w[0].x - 14) + Math.abs(w[0].y - 20) <= 4); }
});

test('duel codes: round-trip, reject junk, clamp levels', () => {
  const s = chooseStarter(newRpg(), 'bluebonnet', 'normal');
  const code = encodeDuel(s);
  assert.match(code, /^PD1\.bluebonnet:\d+$/);
  assert.deepEqual(decodeDuel(code)?.map((f) => f.speciesId), ['bluebonnet']);
  assert.equal(decodeDuel('hello'), null);
  assert.equal(decodeDuel('PD1.notaplant:5'), null);
  assert.equal(decodeDuel('PD1.bluebonnet:5,redbud:5,pecan:5,liveoak:5'), null);
  assert.equal(decodeDuel('PD1.bluebonnet:99')?.[0].level, 40);
});

test('chapter 1: checkpoint fence, barn door, ledges and trainer sight', () => {
  const m = MAPS.prairie;
  const grunts = m.entities.filter((e) => e.crew);
  assert.equal(grunts.length, 2);
  const yc = grunts[0].y;
  assert.ok([...m.tiles[yc]].filter((c) => c === 'T').length >= m.w - 4, 'fence spans the prairie');
  assert.ok(m.exits.some((e) => e.to === 'barn') && MAPS.barn.exits[0].to === 'prairie');
  const back = MAPS.barn.exits[0];
  assert.ok(walkable(m, back.tx, back.ty, ALL_OPEN));
  const ledges = m.tiles.join('').split('').filter((c) => c === 'J').length;
  assert.ok(ledges >= 9, `ledges ${ledges}`);
  // sight: the barn foreman sees down his row, blocked by walls, ignores beaten trainers
  const none = new Set<string>(), show = () => true;
  assert.equal(spotter(MAPS.barn, 6, 2, none, show, () => false)?.id, 'barn-foreman');
  assert.equal(spotter(MAPS.barn, 6, 2, none, show, (id) => id === 'barn-foreman'), undefined);
  assert.equal(spotter(MAPS.barn, 9, 5, none, show, () => false), undefined); // vines in the wall block the view
  assert.equal(spotter(MAPS.barn, 7, 7, none, show, () => false)?.id, 'barn-grunt-0');
  assert.equal(spotter(MAPS.barn, 2, 9, none, show, () => false), undefined);
});

test('story choices: water rewards are exclusive, Bram helps once, and the objective skips beaten crew', () => {
  const base = chooseStarter(newRpg(), 'bluebonnet');
  const atValve = { ...base, flags: { 'tr:barn-foreman': true as const } };
  const beds = play(SCENES.pump, atValve, 0).s;
  const supplies = play(SCENES.pump, atValve, 1).s;
  assert.ok(beds.flags.seedlings_watered && !beds.flags.water_supplies);
  assert.equal(beds.seeds, base.seeds + 3);
  assert.ok(supplies.flags.water_supplies && !supplies.flags.seedlings_watered);
  assert.equal(supplies.items.nectar, 2);
  assert.deepEqual(play(SCENES.pump, beds).s, beds, 'valve cannot pay out twice');

  const vault = { ...base, flags: { rival_turned: true as const, vault_open: true as const } };
  assert.ok(evalCond(MAPS.vault.entities.find((e) => e.id === 'bram_vault')!.visible, vault));
  const helped = play(SCENES.bram_vault, vault, 1).s;
  assert.ok(helped.flags.bram_helps);
  assert.equal(helped.items.nectar, 3);
  assert.deepEqual(play(SCENES.bram_vault, helped).s, helped, 'Bram gifts supplies once');
  const goal = mainTarget({ ...base, flags: { prologue_done: true, 'tr:prairie-grunt-0': true } });
  const second = MAPS.prairie.entities.find((e) => e.id === 'prairie-grunt-1')!;
  assert.equal(goal?.x, second.x);
  assert.equal(goal?.y, second.y);
});
