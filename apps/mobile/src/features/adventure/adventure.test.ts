import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPECIES } from '../dex/species';
import { checkLog, HOURLY_CAP, MIN_GAP_MS, valueFactor } from '../game/antiCheat';
import { ALL_NODES, EXPEDITIONS } from './data';
import { ENERGY_BONUS_CAP, ENERGY_CAP, ENERGY_EVERY_MS, buildQuestions, finishNode, grantEnergy, newAdventure, regen, spendEnergy, starsFor, unlocked } from './engine';

const T = 1_000_000_000;
const ids = new Set(SPECIES.map((s) => s.id));

test('expedition data only references real species and covers the whole dex', () => {
  const used = new Set(ALL_NODES.flatMap((n) => n.speciesIds));
  for (const id of used) assert.ok(ids.has(id), id);
  assert.equal(used.size, SPECIES.length);
  assert.equal(new Set(ALL_NODES.map((n) => n.id)).size, ALL_NODES.length);
});

test('questions: valid answers, 4 name choices incl. the answer, deterministic per attempt', () => {
  for (const node of ALL_NODES) {
    const qs = buildQuestions(node, SPECIES, 0);
    assert.ok(qs.length >= 2, node.id);
    for (const q of qs) {
      assert.ok(q.choices.some((c) => c.id === q.answerId), `${node.id} answer in choices`);
      if (q.kind === 'name') { assert.equal(q.choices.length, 4); assert.equal(new Set(q.choices.map((c) => c.id)).size, 4); assert.equal(q.answerId, q.speciesId); }
      assert.ok(q.clue.length > 5);
    }
    assert.deepEqual(qs, buildQuestions(node, SPECIES, 0));
  }
  assert.notDeepEqual(buildQuestions(ALL_NODES[0], SPECIES, 0), buildQuestions(ALL_NODES[0], SPECIES, 1));
  const trap = buildQuestions(EXPEDITIONS[0].nodes[3], SPECIES, 0);
  assert.equal(trap[0].answerId, 'disagree'); // first trap question is always a wrong claim
});

test('energy: spends, regenerates one per 10 min, real logs add a bonus above the cap', () => {
  let a = newAdventure(T);
  assert.equal(a.energy, ENERGY_CAP);
  a = spendEnergy(a, T)!; a = spendEnergy(a, T)!;
  assert.equal(a.energy, ENERGY_CAP - 2);
  assert.equal(regen(a, T + ENERGY_EVERY_MS * 1.5).energy, ENERGY_CAP - 1);
  assert.equal(regen(a, T + ENERGY_EVERY_MS * 10).energy, ENERGY_CAP);
  let empty = { ...a, energy: 0 };
  assert.equal(spendEnergy(empty, T), null);
  empty = grantEnergy(empty, 3);
  assert.equal(empty.energy, 3);
  assert.equal(grantEnergy(newAdventure(T), 99).energy, ENERGY_BONUS_CAP);
});

test('stars, points and unlocking', () => {
  const node = EXPEDITIONS[0].nodes[0], boss = EXPEDITIONS[0].nodes[4];
  assert.deepEqual([0, 1, 2].map((m) => starsFor(node, m)), [3, 2, 0]);
  assert.deepEqual([0, 1, 2, 3].map((m) => starsFor(boss, m)), [3, 2, 1, 0]);
  let a = newAdventure(T);
  assert.equal(unlocked(a, EXPEDITIONS[0].nodes[1].id), false);
  const f = finishNode(a, node, 1, T);
  assert.equal(f.stars, 2); assert.equal(f.points, 30); assert.deepEqual(f.newSketched, ['bluebonnet']);
  a = f.state;
  assert.equal(unlocked(a, EXPEDITIONS[0].nodes[1].id), true);
  assert.equal(finishNode(a, node, 1, T).points, 0); // no points for repeating
  const better = finishNode(a, node, 0, T);
  assert.equal(better.points, 10); assert.equal(better.state.stars[node.id], 3); assert.deepEqual(better.newSketched, []);
  assert.equal(finishNode(a, node, 2, T).stars, 0); // failed run changes nothing
  assert.equal(finishNode(a, node, 2, T).state, a);
});

test('anti-cheat: speed, hourly cap, duplicates, provisional value', () => {
  const s = (speciesId: string, at: number, cellId = 'c1') => ({ speciesId, cellId, at });
  assert.deepEqual(checkLog([], 'liveoak', 'c1', T), { allowed: true, duplicate: false });
  const fast = checkLog([s('liveoak', T - 5000)], 'pecan', 'c1', T);
  assert.equal(fast.allowed, false);
  if (!fast.allowed) { assert.equal(fast.reason, 'too_fast'); assert.equal(fast.waitMs, MIN_GAP_MS - 5000); }
  const many = Array.from({ length: HOURLY_CAP }, (_, i) => s(`x${i}`, T - 60_000 - i * 60_000));
  const capped = checkLog(many, 'pecan', 'c1', T);
  assert.ok(!capped.allowed && capped.reason === 'hourly_cap');
  assert.deepEqual(checkLog([s('liveoak', T - 3_600_000)], 'liveoak', 'c1', T), { allowed: true, duplicate: true });
  assert.deepEqual(checkLog([s('liveoak', T - 3_600_000)], 'liveoak', 'c2', T), { allowed: true, duplicate: false });
  assert.deepEqual(checkLog([s('liveoak', T - 7 * 3_600_000)], 'liveoak', 'c1', T), { allowed: true, duplicate: false });
  assert.deepEqual([valueFactor('confirmed'), valueFactor(undefined), valueFactor('pending'), valueFactor('disputed')], [1, 1, 0.5, 0.5]);
});
