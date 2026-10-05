import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPECIES } from '../dex/species';
import { RIVALS, seedTerritory } from './rivals';
import { sightingPoints } from './scoring';
import { CLAIM, ME, addInfluence, buildLeaderboard, cellView, holdings, outcomeOf } from './territory';

const sp = (id: string) => SPECIES.find((s) => s.id === id)!;

test('points: rarity, status bonuses and first-sighting bonus', () => {
  assert.equal(sightingPoints(sp('dandelion'), false), 10);
  assert.equal(sightingPoints(sp('liveoak'), false), 15);
  assert.equal(sightingPoints(sp('tallow'), false), 30); // rarity 2 (20) + invasive stewardship bonus (10)
  assert.equal(sightingPoints(sp('beautyberry'), true), 10 * 3 + 5 + 15);
});

test('cellView: fog is personal, claim needs CLAIM points', () => {
  assert.deepEqual([cellView(undefined).state, cellView(undefined).fog], ['unexplored', 1]);
  assert.equal(cellView({ [ME]: CLAIM - 1 }).state, 'explored');
  assert.equal(cellView({ [ME]: CLAIM }).state, 'self');
  assert.equal(cellView({ kestrel: 50 }).state, 'other');
  assert.equal(cellView({ kestrel: 50 }).fog, 1);
});

test('cellView: contested only when I am in the top two and close', () => {
  assert.equal(cellView({ [ME]: 40, kestrel: 48 }).state, 'contested');
  assert.equal(cellView({ [ME]: 31, kestrel: 70 }).state, 'other');
  assert.equal(cellView({ kestrel: 50, wren: 45 }).state, 'other');
  assert.equal(cellView({ [ME]: 80, kestrel: 40 }).state, 'self');
});

test('outcomeOf describes the battle result', () => {
  const t0 = { c: { [ME]: 20 } };
  const before = cellView(t0.c);
  assert.deepEqual(outcomeOf(before, cellView(addInfluence(t0, 'c', ME, 15).c)), { kind: 'claimed', from: null });
  assert.deepEqual(outcomeOf(cellView({ [ME]: 5 }), cellView({ [ME]: 12 })), { kind: 'building', needed: CLAIM - 12 });
  const rival = { [ME]: 20, kestrel: 60 };
  assert.deepEqual(outcomeOf(cellView(rival), cellView({ ...rival, [ME]: 30 })), { kind: 'trailing', gap: 30, rival: 'kestrel' });
  assert.deepEqual(outcomeOf(cellView(rival), cellView({ ...rival, [ME]: 50 })), { kind: 'contested', gap: 10 });
  assert.deepEqual(outcomeOf(cellView(rival), cellView({ ...rival, [ME]: 80 })), { kind: 'claimed', from: 'kestrel' });
});

test('seedTerritory yields one cell of each kind in ring 1', () => {
  const cells = [{ id: 'a0', d: 0 }, ...['b', 'c', 'd', 'e', 'f', 'g'].map((k) => ({ id: `r1${k}`, d: 1 }))];
  const t = seedTerritory(cells);
  const states = cells.filter((c) => c.d === 1).map((c) => cellView(t[c.id]).state).sort();
  assert.deepEqual(states, ['contested', 'explored', 'other', 'self', 'unexplored', 'unexplored']);
  assert.equal(cellView(t.a0).state, 'explored');
});

test('holdings and leaderboard order', () => {
  const t = { a: { [ME]: 40 }, b: { [ME]: 35 }, c: { kestrel: 50 }, d: { [ME]: 10 } };
  assert.deepEqual(holdings(t), { [ME]: 2, kestrel: 1 });
  const rows = buildLeaderboard(500, RIVALS.map((r) => ({ id: r.id, name: r.name, score: r.weekly })), holdings(t));
  assert.equal(rows[0].id, 'kestrel');
  assert.equal(rows.findIndex((r) => r.isMe), 1);
  assert.equal(rows.find((r) => r.isMe)!.cells, 2);
});
