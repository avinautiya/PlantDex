import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPECIES } from '../dex/species';
import { RIVALS, seedTerritory } from './rivals';
import { sightingPoints } from './scoring';
import { HOURLY_CAP, MIN_GAP_MS, checkLog, valueFactor } from './antiCheat';
import { computeBadges, streakDays } from './badges';
import { CSV_HEADER, toCsv } from './export';
import { CLAIM, ME, addInfluence, buildLeaderboard, cellView, holdings, outcomeOf } from './territory';
import type { Sighting } from './types';
import { communityReview, judge, verifyQueue } from './verify';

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


test('points: photo adds 5, planted plants count for half', () => {
  assert.equal(sightingPoints(sp('liveoak'), false, { photo: true }), 20);
  assert.equal(sightingPoints(sp('crapemyrtle'), false, { cultivated: true }), 5);
  assert.equal(sightingPoints(sp('tallow'), true, { cultivated: true, photo: true }), Math.floor((20 + 10 + 15) / 2) + 5);
});

const D = 86_400_000;
const T0 = new Date(2026, 9, 5, 15).getTime();
const obs = (o: Partial<Sighting> = {}): Sighting => ({ id: 'o1', speciesId: 'liveoak', cellId: '8a2a10a2b59ffff', at: T0, points: 10, first: true, newCell: true, ...o });

test('streak counts consecutive local days and survives until midnight', () => {
  assert.equal(streakDays([obs({ at: T0 }), obs({ at: T0 - D }), obs({ at: T0 - 2 * D })], T0), 3);
  assert.equal(streakDays([obs({ at: T0 - D })], T0), 1); // logged yesterday, still alive today
  assert.equal(streakDays([obs({ at: T0 - 2 * D })], T0), 0);
  assert.equal(streakDays([obs({ at: T0 }), obs({ at: T0 - 2 * D })], T0), 1);
});

test('badges derive from observations', () => {
  const list = [obs({ speciesId: 'tallow', photoUri: 'x' }), obs({ id: 'o2', speciesId: 'privet' }), obs({ id: 'o3', speciesId: 'johnsongrass' })];
  const b = Object.fromEntries(computeBadges(list, (id) => sp(id), { verified: 10, streak: 1, held: 3 }).map((x) => [x.id, x]));
  assert.equal(b.sprout.earned, true);
  assert.equal(b.invader.earned, true);
  assert.equal(b.native.earned, false);
  assert.equal(b.verifier.earned, true);
  assert.equal(b.photo.value, 1);
});

test('csv export: header, escaping, and location obscuring', () => {
  const exact = toCsv([obs({ note: 'near "the creek", shady' })], (id) => sp(id), false).split('\n');
  assert.equal(exact[0], CSV_HEADER.join(','));
  assert.ok(exact[1].includes('"near ""the creek"", shady"'));
  assert.ok(exact[1].includes(',150,'));
  const hidden = toCsv([obs()], (id) => sp(id), true).split('\n')[1];
  assert.ok(hidden.includes(',900,'));
  const lat = (line: string) => line.split(',')[11];
  assert.notEqual(lat(hidden), lat(exact[1]));
});

test('verify queue is deterministic per day and judging works', () => {
  const a = verifyQueue('2026-10-05', SPECIES), b = verifyQueue('2026-10-05', SPECIES);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.map((x) => x.id), verifyQueue('2026-10-06', SPECIES).map((x) => x.id));
  assert.equal(a.length, 6);
  const right = a.find((x) => x.claimedId === x.actualId)!, wrong = a.find((x) => x.claimedId !== x.actualId);
  assert.deepEqual(judge(right, 'agree'), { correct: true, points: 8 });
  assert.deepEqual(judge(right, 'disagree'), { correct: false, points: 2 });
  assert.deepEqual(judge(right, 'unsure'), { correct: null, points: 1 });
  if (wrong) { assert.equal(judge(wrong, 'disagree').correct, true); assert.equal(wrong.claimedId === wrong.actualId, false); }
  assert.ok(a.every((x) => SPECIES.find((s) => s.id === x.claimedId)!.form === SPECIES.find((s) => s.id === x.actualId)!.form));
});

test('community review: confirms most, disputes with a same-form look-alike, unsure is harder', () => {
  assert.deepEqual(communityReview('liveoak', 'sure', SPECIES, 0.5, 0), { kind: 'confirmed' });
  const d = communityReview('liveoak', 'sure', SPECIES, 0.95, 0.5);
  assert.equal(d.kind, 'disputed');
  if (d.kind === 'disputed') { assert.notEqual(d.suggestedId, 'liveoak'); assert.equal(sp(d.suggestedId).form, 'tree'); }
  assert.equal(communityReview('liveoak', 'unsure', SPECIES, 0.6, 0).kind, 'disputed');
  assert.equal(communityReview('liveoak', 'likely', SPECIES, 0.6, 0).kind, 'confirmed');
  for (let i = 0; i < 20; i++) { const r = communityReview('bluebonnet', 'sure', SPECIES, 0.99, i / 20); assert.ok(r.kind === 'disputed' && sp(r.suggestedId).form === 'wildflower' && r.suggestedId !== 'bluebonnet'); }
});

test('anti-cheat: speed, hourly cap, duplicates, provisional value', () => {
  const T = 1_000_000_000;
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
