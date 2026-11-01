import assert from 'node:assert/strict';
import test from 'node:test';
import { REGIONS, REGION_ORDER } from './encounter';
import { campRecipes, claimChallenge, craftAtCamp, fieldbook, recordTrailStep, surveyedZones, trailRank } from './fieldbook';
import { chooseStarter, newRpg, sanitizeRpg } from './state';
import { maxHpOf } from './stats';

const started = () => chooseStarter(newRpg(), 'bluebonnet');

test('fieldbook survey: unique valid outdoor zones count and survive saves', () => {
  const base = started();
  let s = recordTrailStep(base, 'prairie', 1, 1);
  assert.equal(surveyedZones(s, 'prairie'), 1);
  assert.equal(recordTrailStep(s, 'prairie', 3, 4), s, 'same 5x5 area is not counted again');
  for (let i = 0; i < 6; i++) s = recordTrailStep(s, 'prairie', i * 5, 10);
  assert.equal(fieldbook(s).find((c) => c.id === 'prairie.roamer')!.ready, true);
  for (const [map, x, y] of [['barn', 2, 2], ['prairie', -1, 1], ['prairie', 30, 1], ['prairie', 1.5, 2]] as const) assert.equal(recordTrailStep(s, map, x, y), s);
  const loaded = sanitizeRpg(JSON.parse(JSON.stringify(s)));
  assert.ok(loaded);
  assert.equal(surveyedZones(loaded, 'prairie'), surveyedZones(s, 'prairie'));
});

test('fieldbook claims: real progress, finite payout, and known stamps only', () => {
  let s = started();
  assert.equal(claimChallenge(s, 'prairie.keeper'), null);
  assert.equal(claimChallenge(s, 'made-up'), null);
  s = { ...s, restored: ['prairie'] };
  const result = claimChallenge(s, 'prairie.keeper');
  assert.ok(result);
  assert.equal(result.state.dew, s.dew + 100);
  assert.equal(result.state.seeds, s.seeds + 2);
  assert.equal(result.state.items.nectar, 1);
  assert.equal(claimChallenge(result.state, 'prairie.keeper'), null);
  const imported = sanitizeRpg(JSON.parse(JSON.stringify(result.state)));
  assert.ok(imported);
  assert.equal(claimChallenge(imported, 'prairie.keeper'), null);
  assert.equal(trailRank({ ...imported, flags: { ...imported.flags, 'stamp:made-up': true } }).stamps, 1);
});

test('fieldbook progress: old collections and restorations receive retroactive credit', () => {
  let s = started();
  const ids = REGIONS.prairie.natives.slice(0, 4);
  s = { ...s, roster: ids.map((speciesId, i) => ({ uid: `p${i}`, speciesId, level: 5, hp: 20, xp: 0 })), restored: [...REGION_ORDER], quests: { vault: 'done', checkpoint: 'done', flowers: 'done' } };
  const cards = fieldbook(s);
  assert.ok(cards.find((c) => c.id === 'prairie.friends')!.ready);
  assert.equal(cards.filter((c) => c.id.endsWith('.keeper') && c.ready).length, 4);
  assert.equal(cards.find((c) => c.id === 'greenwood.neighbors')!.value, 1, 'main story does not count as a side quest');
  assert.equal(cards.length, 24);
});

test('camp crafting: uses resources, heals only active party, and refuses invalid recipes', () => {
  let s = started();
  const uid = s.party[0];
  s = { ...s, dew: 100, seeds: 4, roster: [...s.roster.map((c) => ({ ...c, hp: 1 })), { uid: 'reserve', speciesId: 'liveoak', level: 5, hp: 1, xp: 0 }] };
  assert.equal(campRecipes(s)[0].available, true);
  const rested = craftAtCamp(s, 'rest');
  assert.ok(rested);
  assert.equal(rested.dew, 65);
  assert.equal(rested.roster.find((c) => c.uid === uid)!.hp, maxHpOf('bluebonnet', 5));
  assert.equal(rested.roster.find((c) => c.uid === 'reserve')!.hp, 1);
  assert.equal(craftAtCamp(rested, 'rest'), null, 'full active team cannot waste tea');
  const brewed = craftAtCamp(rested, 'nectar');
  assert.ok(brewed);
  assert.equal(brewed.dew, 45);
  assert.equal(brewed.seeds, 2);
  assert.equal(brewed.items.nectar, 1);
  assert.equal(craftAtCamp({ ...s, dew: 0 }, 'rest'), null);
  assert.equal(craftAtCamp(s, 'forged' as 'rest'), null);
});
