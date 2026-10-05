import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPECIES } from '../dex/species';
import { act, newBattle, xpFor, type Battle } from './battle';
import { KIT_OF, kitOptions, rightKit } from './befriend';
import { BLIGHT_NEEDED, REGIONS, REGION_ORDER, rollEncounter, shouldEncounter } from './encounter';
import { ITEMS } from './items';
import { DELTA, MAPS, WALKABLE, OBSTACLE, tileKey, tileAt, walkable, type GameMap } from './maps';
import { QUESTS } from './quests';
import { rng } from './rng';
import { advance, afterBattle, choose, evalCond, newRun, type BattleCmd, type Cmd, type Cond, type Run } from './script';
import { START_POS, SAVE_KEY, applyBattle, befriend, blackout, blightLeft, chooseStarter, dewFor, ensureTypes, giveItem, hasType, healAll, itemCount, newRpg, restoreRegion, sanitizeRpg, setParty, takeItem } from './state';
import { PROLOGUE, SCENES } from './story';
import { beats, fighterOf, foeOf, maxHpOf, movesOf, multiplier, typeOf, xpNeeded } from './stats';
import type { RpgState } from './types';

const NOW = 1_000_000;
const ALL_OPEN = new Set<string>();
for (const m of Object.values(MAPS)) m.tiles.forEach((row, y) => [...row].forEach((t, x) => { if (t in OBSTACLE || t === 'X') ALL_OPEN.add(tileKey(m.id, x, y)); }));

test('types: rock-paper-scissors and form mapping', () => {
  assert.equal(multiplier('ROOT', 'LEAF'), 1.5); assert.equal(multiplier('LEAF', 'BLOOM'), 1.5); assert.equal(multiplier('BLOOM', 'ROOT'), 1.5);
  assert.equal(multiplier('LEAF', 'ROOT'), 0.67); assert.equal(multiplier('ROOT', 'ROOT'), 1);
  assert.deepEqual([typeOf('liveoak'), typeOf('bluebonnet'), typeOf('bluestem')], ['ROOT', 'BLOOM', 'LEAF']);
  assert.equal(beats('ROOT'), 'LEAF');
  const [a, b] = movesOf('liveoak');
  assert.deepEqual([a.type, b.type], ['ROOT', 'LEAF']);
  assert.ok(maxHpOf('liveoak', 5) > maxHpOf('liveoak', 1));
});

test('every Blight Lord and Blight plant is invasive, every native is not', () => {
  for (const id of REGION_ORDER) {
    const r = REGIONS[id];
    assert.equal(SPECIES.find((s) => s.id === r.boss.speciesId)!.status, 'invasive');
    r.blight.forEach((b) => assert.equal(SPECIES.find((s) => s.id === b)!.status, 'invasive'));
    r.natives.forEach((n) => assert.notEqual(SPECIES.find((s) => s.id === n)!.status, 'invasive'));
  }
});

function mk(allySp: string[], foeSp: string[], opts: { boss?: boolean; seeds?: number; nectar?: number } = {}): Battle {
  const allies = allySp.map((s, i) => { const f = fighterOf({ uid: `a${i}`, speciesId: s, level: 6, hp: 9999 }); return { ...f, hp: f.maxHp }; });
  return newBattle(allies, foeSp.map((s) => foeOf(s, 5, !!opts.boss)), opts.seeds ?? 1, opts);
}

test('battle: damage, type advantage, mend, guard, nectar', () => {
  const r = rng(1);
  let b = mk(['bluebonnet'], ['johnsongrass']);
  const lo = act(b, { k: 'move', i: 0 }, r);
  assert.ok(lo.foes[0].hp < b.foes[0].hp);
  assert.ok(lo.log.join(' ').includes('Not very effective'));
  b = mk(['liveoak'], ['johnsongrass']);
  const hi = act(b, { k: 'move', i: 0 }, rng(1));
  assert.ok(hi.log.join(' ').includes('Super effective'));
  assert.ok(b.foes[0].hp - hi.foes[0].hp > b.foes[0].hp - lo.foes[0].hp);
  let m = { ...b, allies: [{ ...b.allies[0], hp: 10 }] };
  for (let i = 0; i < 3; i++) m = act(m, { k: 'mend' }, rng(2 + i));
  assert.equal(m.allies[0].mends, 0);
  assert.equal(act(m, { k: 'mend' }, rng(9)).log[0], 'No mends left.');
  const g = act(b, { k: 'guard' }, () => 0.5), noGuard = act(b, { k: 'move', i: 0 }, () => 0.5);
  assert.ok(g.allies[0].hp >= noGuard.allies[0].hp);
  let n = mk(['liveoak'], ['tallow'], { nectar: 1 }); n = { ...n, allies: [{ ...n.allies[0], hp: 3 }] };
  const healed = act(n, { k: 'nectar' }, () => 0.99);
  assert.equal(healed.nectar, 0);
  assert.ok(healed.allies[0].hp > 3);
  assert.equal(act(healed, { k: 'nectar' }, rng(1)).log[0], 'No nectar.');
});

test('battle: win, lose, forced switch, seed packs', () => {
  const r = rng(7);
  let b = mk(['liveoak'], ['johnsongrass']);
  b = { ...b, foes: [{ ...b.foes[0], hp: 1 }] };
  b = act(b, { k: 'move', i: 0 }, r);
  assert.equal(b.phase, 'won'); assert.ok(xpFor(b) > 0);
  let t = mk(['bluebonnet', 'liveoak'], ['tallow']);
  t = { ...t, allies: [{ ...t.allies[0], hp: 1 }, t.allies[1]] };
  t = act(t, { k: 'guard' }, () => 0.99);
  assert.equal(t.forced, true);
  assert.equal(act(t, { k: 'move', i: 0 }, r).forced, true);
  t = act(t, { k: 'switch', to: 1 }, r);
  assert.equal(t.active, 1); assert.equal(t.forced, false); assert.equal(t.participants.length, 2);
  let l = mk(['bluebonnet'], ['tallow'], { boss: true });
  l = { ...l, allies: [{ ...l.allies[0], hp: 1 }] };
  l = act(l, { k: 'guard' }, () => 0.99);
  assert.equal(l.phase, 'lost');
  let s = mk(['liveoak'], ['tallow']); s = { ...s, allies: [{ ...s.allies[0], hp: 5 }] };
  s = act(s, { k: 'seed' }, r);
  assert.equal(s.seeds, 0);
  assert.equal(act(s, { k: 'seed' }, r).log[0], 'No seed packs.');
});

test('boss has a bigger health pool than a normal foe', () => {
  assert.ok(foeOf('tallow', 10, true).maxHp > foeOf('tallow', 10, false).maxHp * 1.7);
});

test('befriending: right kit is always offered; encounters are natives to befriend and invasives to fight', () => {
  const r = rng(3);
  for (const sp of SPECIES.filter((s) => s.status !== 'invasive')) { const opts = kitOptions(sp.id, r); assert.equal(new Set(opts).size, 3); assert.ok(opts.some((k) => rightKit(sp.id, k))); }
  assert.ok(SPECIES.every((s) => KIT_OF[s.id]));
  const reg = REGIONS.prairie, r2 = rng(11);
  let befriends = 0, battles = 0;
  for (let i = 0; i < 400; i++) { const e = rollEncounter(reg, new Set(), r2); if (e.kind === 'befriend') { befriends++; assert.ok(reg.natives.includes(e.speciesId)); } else { battles++; assert.ok(reg.blight.includes(e.speciesId)); } }
  assert.ok(befriends > 150 && battles > 100);
  assert.equal(shouldEncounter(2, () => 0), false); assert.equal(shouldEncounter(3, () => 0), true);
});

test('state: starter, befriend, party cap, items, flags, quests, dew, xp', () => {
  let s = chooseStarter(newRpg(), 'liveoak');
  assert.equal(s.party.length, 1); assert.ok(hasType(s, 'ROOT')); assert.ok(!hasType(s, 'LEAF'));
  s = befriend(s, 'firewheel', 4, NOW).state;
  const dup = befriend(s, 'firewheel', 4, NOW); assert.equal(dup.joined, false); assert.equal(dup.state.seeds, 1);
  s = befriend(s, 'bluebonnet', 3, NOW).state;
  const full = befriend(s, 'paintbrush', 3, NOW);
  assert.equal(full.state.party.length, 3); assert.equal(full.inParty, false);
  // items
  let t = giveItem(newRpg(), 'nectar', 2); t = giveItem(t, 'seed', 3); t = giveItem(t, 'pouch');
  assert.deepEqual([itemCount(t, 'nectar'), itemCount(t, 'seed'), itemCount(t, 'pouch')], [2, 3, 1]);
  t = takeItem(t, 'nectar', 5); assert.equal(itemCount(t, 'nectar'), 0);
  // battle rewards incl. dew and nectar carry-back
  let b = mk(['liveoak'], ['johnsongrass'], { seeds: 2, nectar: 1 });
  b = { ...b, allies: [{ ...b.allies[0], uid: full.state.roster[0].uid, level: full.state.roster[0].level }], foes: [{ ...b.foes[0], hp: 1 }], participants: [full.state.roster[0].uid] };
  b = act(b, { k: 'move', i: 0 }, rng(5));
  const rew = applyBattle(full.state, b, { region: 'prairie' }, NOW);
  assert.equal(rew.state.blight.prairie, 1); assert.ok(rew.gains[0].xp > 0); assert.ok(rew.dew > 0); assert.equal(rew.state.dew, rew.dew);
  assert.equal(rew.state.items.nectar, 1); assert.equal(rew.state.seeds, 2);
  assert.ok(dewFor({ ...b, boss: true }) > dewFor(b)); assert.ok(dewFor({ ...b, friendly: true }) < dewFor(b));
  assert.equal(xpNeeded(5), 125);
  assert.equal(setParty(rew.state, [rew.state.roster[3].uid, rew.state.roster[3].uid]).party.length, 1);
});

test('state: ensureTypes, restoreRegion, blackout', () => {
  let s = chooseStarter(newRpg(), 'liveoak');
  const e = ensureTypes(s);
  assert.deepEqual(e.joined.sort(), ['bluebonnet', 'bluestem']);
  assert.ok(hasType(e.state, 'ROOT') && hasType(e.state, 'LEAF') && hasType(e.state, 'BLOOM'));
  assert.equal(ensureTypes(e.state).joined.length, 0);
  s = restoreRegion(e.state, 'prairie');
  assert.deepEqual([s.restored, s.saved], [['prairie'], ['bluebonnet']]);
  assert.equal(restoreRegion(s, 'prairie'), s);
  assert.equal(blightLeft(s, 'timbers'), BLIGHT_NEEDED);
  const down = { ...s, roster: s.roster.map((c) => ({ ...c, hp: 0 })), pos: { map: 'creek', x: 3, y: 3, dir: 'left' as const } };
  const r = blackout(down);
  assert.deepEqual(r.pos, START_POS); assert.ok(r.roster.every((c) => c.hp > 0));
  assert.ok(healAll(down).roster[0].hp > 0);
});

test('save data: round-trips, and bad or tampered data is repaired or rejected', () => {
  let s = chooseStarter(newRpg(), 'liveoak');
  s = befriend(s, 'firewheel', 4, NOW).state;
  s = { ...s, seeds: 3, dew: 120, items: { nectar: 2 }, flags: { prologue_done: true }, quests: { vault: 'active' }, opened: ['prairie:3,3'], chapter: 2, restored: ['prairie'], saved: ['bluebonnet'], pos: { map: 'prairie', x: 9, y: 20, dir: 'up' } };
  const back = sanitizeRpg(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back?.roster, s.roster); assert.deepEqual(back?.pos, s.pos);
  assert.deepEqual([back?.seeds, back?.dew, back?.items.nectar, back?.flags.prologue_done, back?.quests.vault, back?.opened[0], back?.chapter], [3, 120, 2, true, 'active', 'prairie:3,3', 2]);
  assert.equal(sanitizeRpg(null), null); assert.equal(sanitizeRpg({}), null); assert.equal(sanitizeRpg({ started: true, roster: [] }), null); assert.equal(sanitizeRpg('x'), null);
  const bad = sanitizeRpg({ ...JSON.parse(JSON.stringify(s)), roster: [...s.roster, { uid: 'x', speciesId: 'dragon', level: 5, xp: 0, hp: 5 }, { ...s.roster[0] }], party: ['nope', s.roster[0].uid, s.roster[0].uid], pos: { map: 'mars', x: 1, y: 1, dir: 'up' }, restored: ['prairie', 'moon'], seeds: -5, flags: { ok: true, evil: 'yes' }, quests: { a: 'active', b: 'weird' }, items: { x: 'lots' } });
  assert.equal(bad?.roster.length, 2); assert.deepEqual(bad?.party, [s.roster[0].uid]); assert.deepEqual(bad?.pos, START_POS); assert.deepEqual(bad?.restored, ['prairie']);
  assert.equal(bad?.seeds, 0); assert.deepEqual(bad?.flags, { ok: true }); assert.deepEqual(bad?.quests, { a: 'active' }); assert.deepEqual(bad?.items, {});
  assert.equal(typeof SAVE_KEY, 'string');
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
  assert.deepEqual(Object.keys(MAPS).sort(), ['creek', 'hall', 'hollow', 'library', 'nursery', 'prairie', 'seedhaven', 'timbers', 'town', 'vault']);
  for (const m of Object.values(MAPS)) {
    assert.equal(m.tiles.length, m.h);
    m.tiles.forEach((row) => assert.equal(row.length, m.w, `${m.id} row width`));
    assert.ok(walkable(m, m.spawn.x, m.spawn.y, ALL_OPEN), `${m.id} spawn`);
    const blocked = new Set(m.entities.map((e) => `${e.x},${e.y}`));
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
    assert.equal(m.entities.filter((e) => e.kind === 'trainer').length, 2);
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
  const generated = (f: string) => f.startsWith('tr:') || f.startsWith('enter:') || f.startsWith('trg:');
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
  assert.ok(!step(ent('prairie', 'prairie-boss').scenes).includes('battle')); // too strong before 4 Blight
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
  assert.equal(evalCond(gate('prairie').when, { ...s0, flags: { prologue_done: true } }), true);
  assert.equal(evalCond(gate('timbers').when, { ...s0, flags: { prologue_done: true } }), false);
  assert.equal(evalCond(gate('timbers').when, { ...s0, flags: { ch1_done: true } }), true);
  assert.equal(evalCond(gate('creek').when, { ...s0, flags: { ch2_done: true } }), true);
  assert.equal(evalCond(gate('town').when, { ...s0, flags: { ch3_done: true } }), true);
  assert.equal(evalCond(MAPS.town.exits.find((e) => e.to === 'nursery')!.when, s0), false);
  assert.equal(evalCond(MAPS.town.exits.find((e) => e.to === 'nursery')!.when, giveItem(s0, 'nurserykey')), true);
});
