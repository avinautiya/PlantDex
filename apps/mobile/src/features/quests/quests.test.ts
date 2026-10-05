import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPECIES } from '../dex/species';
import type { Sighting } from '../game/types';
import { evaluate, parseFeed, parseRule, type EvalContext } from './engine';
import { dayKey, generateDaily, generateWeekly, startOfDay, weekKey } from './generate';
import type { QuestDef, Rule } from './types';

const known = new Set(SPECIES.map((s) => s.id));
const NOW = new Date(2026, 9, 5, 12, 0, 0); // Mon 5 Oct 2026, local
const q = (rule: Rule, startsAt = startOfDay(NOW), endsAt = startsAt + 86_400_000): QuestDef => ({ id: 'x', scope: 'daily', title: 't', desc: 'd', reward: 10, rule, startsAt, endsAt });
let n = 0;
const s = (speciesId: string, o: Partial<Sighting> = {}): Sighting => ({ id: `t${n++}`, speciesId, cellId: 'c1', at: NOW.getTime(), points: 10, first: false, newCell: false, ...o });
const ctx = (sightings: Sighting[], over: Partial<EvalContext> = {}): EvalContext => ({ sightings, species: (id) => SPECIES.find((x) => x.id === id), month: 10, resolveCell: () => 'T', cellsHeld: 0, ...over });

test('evaluate: counts only sightings inside the quest window', () => {
  const yesterday = s('liveoak', { at: NOW.getTime() - 86_400_000 * 2 });
  const r = evaluate(q({ type: 'log_any', count: 2 }), ctx([s('liveoak'), yesterday]));
  assert.deepEqual(r, { value: 1, goal: 2, done: false });
});

test('evaluate: rule types', () => {
  const all = [s('tallow'), s('liveoak'), s('beautyberry', { first: true, newCell: true }), s('johnsongrass', { cellId: 'T' })];
  assert.equal(evaluate(q({ type: 'log_status', status: 'invasive', count: 5 }), ctx(all)).value, 2);
  assert.equal(evaluate(q({ type: 'log_rarity', min: 3, count: 1 }), ctx(all)).done, true);
  assert.equal(evaluate(q({ type: 'log_species', speciesIds: ['liveoak'], count: 1 }), ctx(all)).done, true);
  assert.equal(evaluate(q({ type: 'log_form', form: 'tree', count: 9 }), ctx(all)).value, 2);
  assert.equal(evaluate(q({ type: 'log_new_species', count: 1 }), ctx(all)).done, true);
  assert.equal(evaluate(q({ type: 'log_distinct_families', count: 9 }), ctx(all)).value, 4);
  assert.equal(evaluate(q({ type: 'log_in_target', target: { ring: 2, slot: 0 }, count: 1 }), ctx(all)).done, true);
  assert.equal(evaluate(q({ type: 'log_in_target', target: { ring: 2, slot: 0 }, count: 1 }), ctx(all, { resolveCell: () => null })).value, 0);
  assert.equal(evaluate(q({ type: 'claim_cells', count: 3 }), ctx([], { cellsHeld: 2 })).value, 2);
  assert.equal(evaluate(q({ type: 'log_in_season', count: 9 }), ctx(all)).value, 4); // all four are showy or present in October
});

test('generator: deterministic per date, rotates daily, uses in-season species', () => {
  const a = generateDaily(NOW, SPECIES), b = generateDaily(NOW, SPECIES);
  assert.deepEqual(a, b);
  const next = generateDaily(new Date(2026, 9, 6, 9), SPECIES);
  assert.notDeepEqual(a.map((x) => x.id), next.map((x) => x.id));
  assert.equal(a.length, 5);
  const hunt = a[1].rule as Extract<Rule, { type: 'log_species' }>;
  assert.ok(SPECIES.find((x) => x.id === hunt.speciesIds[0])!.season.includes(10));
  assert.ok(a[1].hint && a[1].hint.length > 10);
});

test('adventure rule counts cleared stops in the window', () => {
  const log = [{ at: NOW.getTime(), stars: 2 }, { at: NOW.getTime(), stars: 0 }, { at: NOW.getTime() - 3 * 86_400_000, stars: 3 }];
  assert.deepEqual(evaluate(q({ type: 'adventure_nodes', count: 2 }), ctx([], { adventureLog: log })), { value: 1, goal: 2, done: false });
  assert.equal(parseRule({ type: 'adventure_nodes', count: 3 }, known)?.type, 'adventure_nodes');
});

test('generator: windows are the local day and local week (Mon-Sun)', () => {
  const d = generateDaily(NOW, SPECIES)[0];
  assert.equal(d.endsAt - d.startsAt, 86_400_000);
  assert.equal(dayKey(new Date(d.startsAt)), '2026-10-05');
  const wed = new Date(2026, 9, 7, 18);
  assert.equal(weekKey(wed), '2026-10-05');
  const w = generateWeekly(wed);
  assert.equal(w.length, 3);
  assert.equal(dayKey(new Date(w[0].startsAt)), '2026-10-05');
  assert.notEqual(weekKey(new Date(2026, 9, 11, 23)), weekKey(new Date(2026, 9, 12, 1)));
});

test('feed: validates, skips bad entries, filters by date, never throws', () => {
  const good = { id: 'fall', title: 'Fall Color', desc: 'Find fall color.', reward: 100, startsAt: '2026-10-01T00:00:00', endsAt: '2026-11-01T00:00:00', rule: { type: 'log_species', speciesIds: ['tallow'], count: 2 } };
  const expired = { ...good, id: 'old', startsAt: '2026-03-01T00:00:00', endsAt: '2026-04-01T00:00:00' };
  const unknownRule = { ...good, id: 'bad1', rule: { type: 'teleport', count: 1 } };
  const unknownSpecies = { ...good, id: 'bad2', rule: { type: 'log_species', speciesIds: ['unobtainium'], count: 1 } };
  const hugeReward = { ...good, id: 'bad3', reward: 1_000_000 };
  const r = parseFeed({ version: 1, events: [good, expired, unknownRule, unknownSpecies, hugeReward, null, 5] }, known, NOW.getTime());
  assert.deepEqual(r.events.map((e) => e.id), ['e-fall']);
  assert.equal(r.skipped, 5);
  assert.deepEqual(parseFeed(null, known, 0), { events: [], skipped: 0 });
  assert.deepEqual(parseFeed({ version: 2, events: [good] }, known, NOW.getTime()).events, []);
  assert.equal(parseRule({ type: 'log_any', count: 0 }, known), null);
  assert.equal(parseRule({ type: 'log_any', count: 3.5 }, known), null);
});
