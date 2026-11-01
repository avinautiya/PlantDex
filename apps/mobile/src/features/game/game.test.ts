import assert from 'node:assert/strict';
import { fieldLevel, lookForNow, metres, walkStep } from './progress';
import { sanitizeField } from './fieldSave';
import { confirmChance, evidence, evidencePoints } from './evidence';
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

// ---------------------------------------------------------------- field progress

test('field level: curve, titles and progress', () => {
  assert.deepEqual(fieldLevel(0), { level: 1, title: 'SEEDLING', into: 0, need: 100, progress: 0 });
  assert.equal(fieldLevel(99).level, 1);
  assert.equal(fieldLevel(100).level, 2);
  assert.equal(fieldLevel(100 + 140).level, 3);
  assert.equal(fieldLevel(100 + 140).title, 'SPROUT');
  assert.ok(fieldLevel(100000).title === 'BOTANIST');
  assert.ok(fieldLevel(170).progress > 0 && fieldLevel(170).progress < 1);
});

test('look for now: in season, unlogged, natives and common ones first', () => {
  const april = lookForNow(4, new Set());
  assert.equal(april.length, 3);
  assert.ok(april.every((s) => s.season.includes(4)));
  assert.ok(april[0].status === 'native');
  const logged = new Set(april.map((s) => s.id));
  assert.ok(lookForNow(4, logged).every((s) => !logged.has(s.id)));
});

test('walking: real steps count, jitter and driving do not', () => {
  const a: [number, number] = [-96.7736532, 33.1029959];
  const b: [number, number] = [-96.7736532, 33.1030959]; // ~11 m north
  assert.ok(Math.abs(metres(a, b) - 11.1) < 0.5);
  assert.ok(walkStep(a, b, 10_000) > 10);          // 1.1 m/s walk
  assert.equal(walkStep(a, b, 1_000), 0);          // 11 m/s: a car
  assert.equal(walkStep(a, [a[0], a[1] + 0.000005], 5_000), 0); // < 2 m jitter
});

test('field save: keeps good records, drops junk and unknown species', () => {
  const known = new Set(['liveoak']);
  assert.equal(sanitizeField(null, known), null);
  assert.equal(sanitizeField({ v: 2 }, known), null);
  const s = sanitizeField({
    v: 1,
    sightings: [{ id: 'a', speciesId: 'liveoak', cellId: 'c', at: 1, points: 10 }, { id: 'b', speciesId: 'gone', cellId: 'c', at: 1, points: 10 }, { id: 'c', speciesId: 'liveoak', cellId: 'c', at: 1, points: 99999 }, 'junk'],
    bonuses: [{ at: 1, points: 5, label: 'Walked' }, { at: 1, points: -3, label: 'x' }],
    claimed: ['q1', 7], territory: { c: { me: 30, bad: 'x' } }, votes: { v1: { vote: 'agree', correct: true }, v2: 'nope' },
    walk: { day: '2026-10-05', meters: 820, paid: 1 }, privacy: false,
  }, known)!;
  assert.deepEqual(s.sightings.map((x) => x.id), ['a']);
  assert.equal(s.bonuses.length, 1);
  assert.deepEqual(s.claimed, ['q1']);
  assert.deepEqual(s.territory, { c: { me: 30 } });
  assert.deepEqual(Object.keys(s.votes), ['v1']);
  assert.equal(s.walk.meters, 820);
  assert.equal(s.privacy, false);
});

test('field save: legacy sample observations never become real field evidence', () => {
  const known = new Set(['liveoak']);
  const row = { speciesId: 'liveoak', cellId: 'cell', at: 123, points: 10 };
  const save = sanitizeField({ v: 1, sightings: [{ ...row, id: 'seed-0' }, { ...row, id: 'player-log-1' }] }, known);
  assert.deepEqual(save?.sightings.map((x) => x.id), ['player-log-1']);
});

test('field save: notebook, chest and level claims are validated', () => {
  const s = sanitizeField({
    v: 1,
    notebook: [{ id: 'n1', name: 'purple passionflower', at: 1, points: 15, cellId: 'c', taxonId: 51453, refPhoto: 'https://x/y.jpg', status: 'pending' }, { id: 'n2', name: 'x'.repeat(200), at: 1, points: 5, cellId: 'c' }, { id: 'n3', name: 'cheat', at: 1, points: 9999, cellId: 'c' }],
    chest: { last: '2026-10-04', day: 9 }, levelClaims: [2, 3, 1, 'x', 500],
  }, new Set())!;
  assert.deepEqual(s.notebook.map((n) => n.id), ['n1']);
  assert.equal(s.notebook[0].status, 'pending');
  assert.deepEqual(s.chest, { last: '2026-10-04', day: 1 });
  assert.deepEqual(s.levelClaims, [2, 3]);
});

test('evidence: nearby records, season, field marks and photos add up; tiers gate trust and points', () => {
  const sp = { sci: 'Lupinus texensis', season: [3, 4, 5] };
  const near = new Set(['lupinus texensis']);
  const strong = evidence({ species: sp, month: 4, nearby: near, marksChecked: 3, marksTotal: 3, photo: 'fresh' });
  assert.equal(strong.score, 100); assert.equal(strong.tier, 'strong');
  const couch = evidence({ species: sp, month: 10, nearby: new Set(['quercus virginiana']), marksChecked: 0, marksTotal: 3, photo: 'none' });
  assert.equal(couch.score, 0); assert.equal(couch.tier, 'weak');
  assert.equal(evidence({ species: sp, month: 4, nearby: new Set(['lupinus subcarnosus']), marksChecked: 0, marksTotal: 3, photo: 'none' }).parts[0].got, 15);
  assert.equal(evidence({ species: sp, month: 4, nearby: null, marksChecked: 0, marksTotal: 3, photo: 'none' }).parts[0].got, 12);
  assert.equal(evidence({ species: sp, month: 4, nearby: near, marksChecked: 2, marksTotal: 3, photo: 'old' }).tier, 'strong');
  assert.equal(evidencePoints(20, strong), 30); assert.equal(evidencePoints(20, couch), 10);
  assert.ok(confirmChance(100, 'sure') > 0.9 && confirmChance(0, 'unsure') < 0.2);
});
