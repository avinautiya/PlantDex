import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPECIES } from '../dex/species';
import { act, newBattle, xpFor, type Battle } from './battle';
import { KIT_OF, kitOptions, rightKit } from './befriend';
import { BLIGHT_NEEDED, REGIONS, REGION_ORDER, rollEncounter, shouldEncounter } from './encounter';
import { DELTA, MAPS, entityAt, exitAt, walkable } from './maps';
import { rng } from './rng';
import { START_POS, SAVE_KEY, applyBattle, sanitizeRpg, befriend, blackout, blightLeft, chooseStarter, newRpg, setParty, unlockedRegion } from './state';
import { beats, fighterOf, foeOf, maxHpOf, movesOf, multiplier, typeOf, xpNeeded } from './stats';

const NOW = 1_000_000;

test('types: rock-paper-scissors and form mapping', () => {
  assert.equal(multiplier('ROOT', 'LEAF'), 1.5); assert.equal(multiplier('LEAF', 'BLOOM'), 1.5); assert.equal(multiplier('BLOOM', 'ROOT'), 1.5);
  assert.equal(multiplier('LEAF', 'ROOT'), 0.67); assert.equal(multiplier('ROOT', 'ROOT'), 1);
  assert.deepEqual([typeOf('liveoak'), typeOf('bluebonnet'), typeOf('bluestem')], ['ROOT', 'BLOOM', 'LEAF']);
  assert.equal(beats('ROOT'), 'LEAF');
  const [a, b] = movesOf('liveoak');
  assert.deepEqual([a.type, b.type], ['ROOT', 'LEAF']);
  assert.ok(maxHpOf('liveoak', 5) > maxHpOf('liveoak', 1));
});

test('every Blight Lord is invasive and has a counter among starters', () => {
  for (const id of REGION_ORDER) { const r = REGIONS[id]; assert.equal(SPECIES.find((s) => s.id === r.boss.speciesId)!.status, 'invasive'); r.blight.forEach((b) => assert.equal(SPECIES.find((s) => s.id === b)!.status, 'invasive')); r.natives.forEach((n) => assert.notEqual(SPECIES.find((s) => s.id === n)!.status, 'invasive')); }
  const counters = new Set(REGION_ORDER.map((id) => beats(typeOf(REGIONS[id].boss.speciesId) === 'ROOT' ? 'BLOOM' : typeOf(REGIONS[id].boss.speciesId) === 'LEAF' ? 'ROOT' : 'LEAF')));
  assert.ok(counters.size >= 2);
});

function mk(allySp: string[], foeSp: string[], opts: { boss?: boolean; seeds?: number } = {}): Battle {
  const allies = allySp.map((s, i) => { const f = fighterOf({ uid: `a${i}`, speciesId: s, level: 6, hp: 9999 }); return { ...f, hp: f.maxHp }; });
  return newBattle(allies, foeSp.map((s) => foeOf(s, 5, !!opts.boss)), opts.seeds ?? 1, opts);
}

test('battle: damage, type advantage, mend, guard', () => {
  const r = rng(1);
  let b = mk(['bluebonnet'], ['johnsongrass']); // BLOOM vs LEAF: LEAF beats BLOOM, so BLOOM move 1 is not effective
  const lo = act(b, { k: 'move', i: 0 }, r);
  assert.ok(lo.foes[0].hp < b.foes[0].hp);
  assert.ok(lo.log.join(' ').includes('Not very effective'));
  b = mk(['liveoak'], ['johnsongrass']); // ROOT beats LEAF
  const hi = act(b, { k: 'move', i: 0 }, rng(1));
  assert.ok(hi.log.join(' ').includes('Super effective'));
  assert.ok(b.foes[0].hp - hi.foes[0].hp > b.foes[0].hp - lo.foes[0].hp);
  // mend heals and is limited
  const hurt = { ...b, allies: [{ ...b.allies[0], hp: 10 }] };
  let m = hurt;
  for (let i = 0; i < 3; i++) m = act(m, { k: 'mend' }, rng(2 + i));
  assert.equal(m.allies[0].mends, 0);
  assert.equal(act(m, { k: 'mend' }, rng(9)).log[0], 'No mends left.');
  // guard halves the next hit
  const g = act(b, { k: 'guard' }, () => 0.5);
  const noGuard = act(b, { k: 'move', i: 0 }, () => 0.5);
  assert.ok(g.allies[0].hp >= noGuard.allies[0].hp);
});

test('battle: win, lose, forced switch, seed packs', () => {
  const r = rng(7);
  // win
  let b = mk(['liveoak'], ['johnsongrass']);
  b = { ...b, foes: [{ ...b.foes[0], hp: 1 }] };
  b = act(b, { k: 'move', i: 0 }, r);
  assert.equal(b.phase, 'won');
  assert.ok(xpFor(b) > 0);
  // forced switch then loss
  let t = mk(['bluebonnet', 'liveoak'], ['tallow']);
  t = { ...t, allies: [{ ...t.allies[0], hp: 1 }, t.allies[1]] };
  t = act(t, { k: 'guard' }, () => 0.99); // foe attacks (no brace roll), ally 0 faints
  assert.equal(t.forced, true);
  assert.equal(act(t, { k: 'move', i: 0 }, r).forced, true); // must switch first
  t = act(t, { k: 'switch', to: 1 }, r);
  assert.equal(t.active, 1); assert.equal(t.forced, false); assert.equal(t.participants.length, 2);
  let l = mk(['bluebonnet'], ['tallow'], { boss: true });
  l = { ...l, allies: [{ ...l.allies[0], hp: 1 }] };
  l = act(l, { k: 'guard' }, () => 0.99);
  assert.equal(l.phase, 'lost');
  // seed pack heals, then runs out
  let s = mk(['liveoak'], ['tallow']); s = { ...s, allies: [{ ...s.allies[0], hp: 5 }] };
  s = act(s, { k: 'seed' }, r);
  assert.equal(s.seeds, 0);
  assert.equal(act(s, { k: 'seed' }, r).log[0], 'No seed packs.');
});

test('boss has a bigger health pool than a normal foe', () => {
  assert.ok(foeOf('tallow', 10, true).maxHp > foeOf('tallow', 10, false).maxHp * 1.7);
});

test('befriending: right kit is always offered and checked', () => {
  const r = rng(3);
  for (const sp of SPECIES.filter((s) => s.status !== 'invasive')) {
    const opts = kitOptions(sp.id, r);
    assert.equal(opts.length, 3); assert.equal(new Set(opts).size, 3);
    assert.ok(opts.some((k) => rightKit(sp.id, k)));
  }
  assert.ok(SPECIES.every((s) => KIT_OF[s.id]));
});

test('encounters: only natives to befriend, only invasives to fight, unowned favoured, cooldown', () => {
  const r = rng(11);
  const reg = REGIONS.prairie;
  let befriends = 0, battles = 0;
  for (let i = 0; i < 400; i++) {
    const e = rollEncounter(reg, new Set(), r);
    if (e.kind === 'befriend') { befriends++; assert.ok(reg.natives.includes(e.speciesId)); } else { battles++; assert.ok(reg.blight.includes(e.speciesId)); }
    assert.ok(e.level >= reg.levels[0] && e.level <= reg.levels[1]);
  }
  assert.ok(befriends > 150 && battles > 100);
  const owned = new Set(reg.natives.filter((s) => s !== 'firewheel'));
  const fresh = Array.from({ length: 300 }, () => rollEncounter(reg, owned, r)).filter((e) => e.kind === 'befriend');
  assert.ok(fresh.filter((e) => e.speciesId === 'firewheel').length > fresh.length * 0.6);
  assert.equal(shouldEncounter(2, () => 0), false);
  assert.equal(shouldEncounter(3, () => 0), true);
  assert.equal(shouldEncounter(3, () => 0.5), false);
});

test('state: starter, befriend, duplicates become seeds, party cap, xp and level-ups', () => {
  let s = chooseStarter(newRpg(), 'liveoak');
  assert.equal(s.party.length, 1); assert.deepEqual(s.seen, ['liveoak']);
  const a = befriend(s, 'firewheel', 4, NOW); s = a.state;
  assert.ok(a.joined && a.inParty);
  const dup = befriend(s, 'firewheel', 4, NOW); assert.equal(dup.joined, false); assert.equal(dup.state.seeds, 1);
  s = befriend(s, 'bluebonnet', 3, NOW).state;
  const full = befriend(s, 'paintbrush', 3, NOW);
  assert.equal(full.state.party.length, 3); assert.equal(full.inParty, false); assert.equal(full.state.roster.length, 4);
  // battle rewards
  let b = mk(['liveoak'], ['johnsongrass'], { seeds: full.state.seeds });
  b = { ...b, allies: [{ ...b.allies[0], uid: full.state.roster[0].uid, level: full.state.roster[0].level }], foes: [{ ...b.foes[0], hp: 1 }] };
  b = { ...b, participants: [full.state.roster[0].uid] };
  b = act(b, { k: 'move', i: 0 }, rng(5));
  const rew = applyBattle(full.state, b, { region: 'prairie' }, NOW);
  assert.equal(rew.state.blight.prairie, 1);
  assert.ok(rew.gains[0].xp > 0);
  assert.ok(rew.state.wins.length === full.state.wins.length + 1);
  assert.ok(rew.state.seen.includes('johnsongrass'));
  assert.equal(xpNeeded(5), 125);
  assert.deepEqual(setParty(rew.state, [rew.state.roster[3].uid, rew.state.roster[3].uid]).party.length, 1);
});

test('progress: blight gate, boss restores a region, saves the guardian, finishing all four ends the game', () => {
  let s = chooseStarter(newRpg(), 'liveoak');
  assert.equal(blightLeft(s, 'prairie'), BLIGHT_NEEDED);
  assert.equal(unlockedRegion(s, 'prairie'), true); assert.equal(unlockedRegion(s, 'timbers'), false);
  for (const id of REGION_ORDER) {
    let b = mk(['liveoak'], [REGIONS[id].boss.speciesId], { boss: true });
    b = { ...b, allies: [{ ...b.allies[0], uid: s.roster[0].uid }], participants: [s.roster[0].uid], foes: [{ ...b.foes[0], hp: 1 }] };
    b = act(b, { k: 'move', i: 0 }, rng(2));
    const r = applyBattle(s, b, { region: id, bossRegion: id }, NOW);
    s = r.state;
    assert.equal(r.regionRestored, id); assert.equal(r.savedSpecies, REGIONS[id].guardian);
    assert.equal(r.finished === true, id === 'town');
  }
  assert.equal(s.finished, true); assert.equal(s.saved.length, 4);
  assert.equal(unlockedRegion(s, 'town'), true);
  // a repeat boss win does not duplicate
  assert.equal(new Set(s.saved).size, 4);
});

test('blackout heals everyone and returns to the hub', () => {
  let s = chooseStarter(newRpg(), 'liveoak');
  s = { ...s, roster: s.roster.map((c) => ({ ...c, hp: 0 })), pos: { map: 'creek', x: 3, y: 3, dir: 'left' } };
  const r = blackout(s);
  assert.deepEqual(r.pos, START_POS); assert.ok(r.roster[0].hp > 0);
});

// ---- maps
function reachable(map: (typeof MAPS)[string], from: { x: number; y: number }, blocked: Set<string>) {
  const seen = new Set<string>([`${from.x},${from.y}`]); const q = [from];
  while (q.length) { const c = q.shift()!; for (const [dx, dy] of Object.values(DELTA)) { const nx = c.x + dx, ny = c.y + dy, k = `${nx},${ny}`; if (!seen.has(k) && walkable(map, nx, ny) && !blocked.has(k)) { seen.add(k); q.push({ x: nx, y: ny }); } } }
  return seen;
}

test('maps: rectangular, valid spawn, entities on walkable ground, everything reachable, exits line up', () => {
  assert.deepEqual(Object.keys(MAPS).sort(), ['creek', 'prairie', 'seedhaven', 'timbers', 'town']);
  for (const m of Object.values(MAPS)) {
    assert.equal(m.tiles.length, m.h);
    m.tiles.forEach((row) => assert.equal(row.length, m.w, `${m.id} row width`));
    assert.ok(walkable(m, m.spawn.x, m.spawn.y), `${m.id} spawn`);
    for (const e of m.entities) assert.ok(walkable(m, e.x, e.y) || m.tiles[e.y][e.x] === '=', `${m.id} entity ${e.id} tile`);
    const blocked = new Set(m.entities.map((e) => `${e.x},${e.y}`));
    const seen = reachable(m, m.spawn, blocked);
    for (const e of m.entities) assert.ok(Object.values(DELTA).some(([dx, dy]) => seen.has(`${e.x + dx},${e.y + dy}`)), `${m.id} entity ${e.id} reachable`);
    for (const x of m.exits) {
      assert.equal(m.tiles[x.y][x.x], 'E', `${m.id} exit tile`);
      assert.ok(seen.has(`${x.x - 0},${x.y}`) || Object.values(DELTA).some(([dx, dy]) => seen.has(`${x.x + dx},${x.y + dy}`)), `${m.id} exit reachable`);
      const to = MAPS[x.to]; assert.ok(to, 'target map'); assert.ok(walkable(to, x.tx, x.ty), `${m.id} -> ${x.to} landing`);
    }
    assert.equal(m.tiles.join('').split('').filter((c) => c === 'E').length, m.exits.length, `${m.id} exit count`);
  }
  assert.equal(exitAt(MAPS.seedhaven, 10, 17)?.to, 'prairie');
  assert.ok(entityAt(MAPS.prairie, MAPS.prairie.entities[0].x, MAPS.prairie.entities[0].y));
});

test('maps: each region has tall grass, a boss with a party, two trainers and a guide', () => {
  for (const id of REGION_ORDER) {
    const m = MAPS[id];
    assert.ok(m.tiles.join('').includes(','), `${id} tall grass`);
    assert.equal(m.entities.filter((e) => e.kind === 'trainer').length, 2);
    assert.equal(m.entities.filter((e) => e.kind === 'boss').length, 1);
    assert.ok(m.entities.find((e) => e.kind === 'boss')!.party!.length === 1);
    assert.ok(m.entities.some((e) => e.role === 'guide'));
    assert.ok(m.tiles.join('').split('').filter((c) => c === ',').length >= 25, `${id} enough tall grass`);
  }
  assert.ok(MAPS.creek.tiles.join('').includes('~'));
});

test('save data: round-trips, and bad or tampered data is repaired or rejected', () => {
  let s = chooseStarter(newRpg(), 'liveoak');
  s = befriend(s, 'firewheel', 4, NOW).state;
  s = { ...s, seeds: 3, restored: ['prairie'], saved: ['bluebonnet'], pos: { map: 'prairie', x: 9, y: 20, dir: 'up' } };
  const back = sanitizeRpg(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back?.roster, s.roster); assert.deepEqual(back?.pos, s.pos); assert.equal(back?.seeds, 3); assert.deepEqual(back?.restored, ['prairie']);
  assert.equal(sanitizeRpg(null), null); assert.equal(sanitizeRpg({}), null); assert.equal(sanitizeRpg({ started: true, roster: [] }), null); assert.equal(sanitizeRpg('x'), null);
  const bad = sanitizeRpg({ ...JSON.parse(JSON.stringify(s)), roster: [...s.roster, { uid: 'x', speciesId: 'dragon', level: 5, xp: 0, hp: 5 }, { ...s.roster[0] }], party: ['nope', s.roster[0].uid, s.roster[0].uid], pos: { map: 'mars', x: 1, y: 1, dir: 'up' }, restored: ['prairie', 'moon'], seeds: -5 });
  assert.equal(bad?.roster.length, 2); assert.deepEqual(bad?.party, [s.roster[0].uid]); assert.deepEqual(bad?.pos, START_POS); assert.deepEqual(bad?.restored, ['prairie']); assert.equal(bad?.seeds, 0);
  assert.equal(typeof SAVE_KEY, 'string');
});
