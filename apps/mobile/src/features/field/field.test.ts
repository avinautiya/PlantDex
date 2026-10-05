import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITS, spend } from './apiBudget';
import { analyticsOn, validCode } from '../../lib/analytics';
import { MAX_BACKUP_BYTES, makeBackup, parseBackup } from '../../lib/backup';
import { areaOf, buildHotspots, fmtDistance, parseSpeciesCounts, speciesCountsUrl, matchSpecies, nearbyUrl, parseObservations, roundCoord, towards } from './nearby';
import { compass, isWindy, parseWind, windStrength, windUrl } from './wind';
import { nicheLabel, nichePoints, parseTaxa, taxaUrl } from './taxa';
import { CHEST_TRACK, chestState, levelLoot, lootText } from '../game/rewards';

const o = (id: number, loc: string, name: string, extra: Record<string, unknown> = {}) => ({ id, location: loc, observed_on: '2026-09-27', taxon: { name, preferred_common_name: name, rank: 'species' }, photos: [{ url: 'https://static.inaturalist.org/photos/1/square.jpg' }], ...extra });

test('nearby: privacy rounding and request shape', () => {
  assert.equal(roundCoord(33.1029959), 33.1);
  assert.equal(roundCoord(-96.7736532), -96.77);
  const u = nearbyUrl(33.1029959, -96.7736532, '2024-10-05');
  assert.ok(u.includes('lat=33.1') && u.includes('lng=-96.77') && !u.includes('33.1029'));
  assert.ok(u.includes('quality_grade=research') && u.includes('geoprivacy=open') && u.includes('iconic_taxa=Plantae'));
});

test('nearby: parsing skips obscured, unidentified and malformed records', () => {
  const list = parseObservations({ results: [
    o(1, '33.1091,-96.7836', 'Quercus virginiana'),
    o(2, '33.1091,-96.7836', 'Secret orchid', { obscured: true }),
    o(3, 'nonsense', 'Bad location'),
    o(4, '33.1,-96.7', 'Quercus', { taxon: { name: 'Quercus', rank: 'genus' } }),
    { id: 5 },
  ] });
  assert.deepEqual(list.map((x) => x.id), [1]);
  assert.equal(parseObservations(null).length, 0);
  assert.equal(parseObservations({ results: 'x' }).length, 0);
});

test('nearby: hotspots group nearby records, match the dex and rank by variety', () => {
  const obs = parseObservations({ results: [
    o(1, '33.10910,-96.78360', 'Quercus virginiana'), o(2, '33.10912,-96.78362', 'Ratibida columnifera'), o(3, '33.10911,-96.78361', 'Quercus virginiana'),
    o(4, '33.12000,-96.75000', 'Pistacia chinensis'), o(5, '33.12001,-96.75001', 'Pistacia chinensis'),
    o(6, '33.20000,-96.60000', 'Lonely plant'),
  ] });
  const spots = buildHotspots(obs);
  assert.equal(spots.length, 2); // the single record does not make a hotspot
  assert.equal(spots[0].species.length, 2);
  assert.equal(spots[0].count, 3);
  assert.equal(spots[0].species[0].dexId, 'liveoak');
  assert.equal(matchSpecies('Lupinus texensis'), 'bluebonnet');
  assert.equal(matchSpecies('Something else'), null);
});

test('nearby: distance and direction for guidance', () => {
  const t = towards([-96.7736, 33.1029], [-96.7736, 33.1129]);
  assert.equal(t.dir, 'N');
  assert.ok(Math.abs(t.m - 1112) < 15);
  assert.equal(towards([-96.7736, 33.1029], [-96.7636, 33.1029]).dir, 'E');
  assert.equal(fmtDistance(347), '350 M');
  assert.equal(fmtDistance(2345), '2.3 KM');
});

test('wind: parse, compass and strength', () => {
  const w = parseWind({ current: { wind_speed_10m: 19.6, wind_direction_10m: 58, wind_gusts_10m: 31 } })!;
  assert.equal(w.kmh, 19.6); assert.equal(w.gust, 31); assert.equal(compass(w.fromDeg), 'NE'); assert.ok(isWindy(w));
  assert.equal(parseWind({}), null);
  assert.equal(windStrength(0), 0.15); assert.equal(windStrength(100), 1);
  assert.ok(windUrl(33.1029959, -96.7736532).includes('latitude=33.1&'));
});

test('taxa: only plants at useful ranks, rarer finds pay more', () => {
  const t = parseTaxa({ results: [
    { id: 1, name: 'Passiflora incarnata', preferred_common_name: 'purple passionflower', rank: 'species', iconic_taxon_name: 'Plantae', observations_count: 41195, default_photo: { square_url: 'https://x/y.jpg' } },
    { id: 2, name: 'Passifloraceae', rank: 'family', iconic_taxon_name: 'Plantae' },
    { id: 3, name: 'Disonycha', rank: 'species', iconic_taxon_name: 'Insecta' },
    { id: 4, name: 'Rara avis', rank: 'species', iconic_taxon_name: 'Plantae', observations_count: 40 },
  ] });
  assert.deepEqual(t.map((x) => x.id), [1, 4]);
  assert.equal(nichePoints(t[0], false), 10);
  assert.equal(nichePoints(t[1], true), 25);
  assert.equal(nichePoints(null, false), 6);
  assert.equal(nicheLabel(t[1]), 'RARE FIND');
  assert.ok(taxaUrl('passion flower').includes('taxon_id=47126'));
});

test('rewards: daily chest track advances, resets after a missed day, needs real activity', () => {
  assert.deepEqual(chestState('2026-10-05', { last: null, day: 0 }, false), { claimed: false, ready: false, day: 1, loot: CHEST_TRACK[0] });
  assert.equal(chestState('2026-10-05', { last: null, day: 0 }, true).ready, true);
  assert.equal(chestState('2026-10-05', { last: '2026-10-04', day: 3 }, true).day, 4);
  assert.equal(chestState('2026-10-05', { last: '2026-10-04', day: 7 }, true).day, 1);
  assert.equal(chestState('2026-10-05', { last: '2026-10-02', day: 5 }, true).day, 1);
  assert.equal(chestState('2026-10-05', { last: '2026-10-05', day: 2 }, true).claimed, true);
  assert.ok(CHEST_TRACK[6].xp > CHEST_TRACK[0].xp);
  assert.ok(levelLoot(5).dew > levelLoot(4).dew * 1.5);
  assert.equal(lootText({ xp: 10, dew: 30, seeds: 0, nectar: 0 }), '+10 XP · 30 DEW');
});

test('api budget: daily caps per kind, reset each day', () => {
  let l = spend(null, 'inat', '2026-10-05')!;
  assert.equal(l.used.inat, 1);
  for (let i = 1; i < LIMITS.inat; i++) l = spend(l, 'inat', '2026-10-05')!;
  assert.equal(spend(l, 'inat', '2026-10-05'), null);
  assert.ok(spend(l, 'wind', '2026-10-05'));
  assert.equal(spend(l, 'inat', '2026-10-06')?.used.inat, 1);
});

test('nearby: areas are ~2 km tiles, so walking around does not refetch', () => {
  const a = areaOf(33.1029959, -96.7736532), b = areaOf(33.1051, -96.7752), far = areaOf(33.15, -96.77);
  assert.equal(a.key, b.key);
  assert.notEqual(a.key, far.key);
  assert.ok(Math.abs(a.lat - 33.1029959) < 0.02 && Math.abs(a.lng + 96.7736532) < 0.02);
});

test('nearby: species list for evidence', () => {
  assert.deepEqual(parseSpeciesCounts({ results: [{ taxon: { name: 'Taraxacum officinale' } }, {}, { taxon: { name: 7 } }] }), ['taraxacum officinale']);
  assert.deepEqual(parseSpeciesCounts(null), []);
  assert.ok(speciesCountsUrl(40.7813, -73.974).includes('lat=40.78') && speciesCountsUrl(40.7813, -73.974).includes('per_page=500'));
});

test('analytics: only valid site codes, and counting is off by default', () => {
  assert.ok(validCode('plantdex-research')); assert.ok(validCode('abc'));
  assert.ok(!validCode('')); assert.ok(!validCode('a'));
  assert.ok(!validCode('x.evil.com/')); assert.ok(!validCode('A B')); assert.ok(!validCode('a'.repeat(40)));
  assert.equal(analyticsOn(), false); // no window and no code in tests
});

test('backup: round trip, junk and oversize are refused', () => {
  const text = makeBackup({ v: 1, sightings: [] }, { started: true }, 123);
  const r = parseBackup(text);
  assert.ok(r.ok && r.backup.at === 123 && (r.backup.rpg as { started: boolean }).started);
  assert.equal(parseBackup('hello').ok, false);
  assert.equal(parseBackup(JSON.stringify({ app: 'other', v: 1, at: 1, field: {} })).ok, false);
  assert.equal(parseBackup(JSON.stringify({ app: 'plantdex', v: 1, at: 1 })).ok, false);
  assert.equal(parseBackup('x'.repeat(MAX_BACKUP_BYTES + 1)).ok, false);
});

test('nearby: hotspot cap is per area, so a new area is never crowded out by the first', () => {
  const rec = (id: number, lat: number, lng: number, sci: string) => ({ id, lat, lng, sci, common: sci, date: '', photo: null });
  // area A: three rich clusters; area B: one modest cluster far away
  const a = [...Array(6)].map((_, i) => rec(i, 33.10 + (i % 2) * 0.00001, -96.77, `sp${i}`)).concat([...Array(6)].map((_, i) => rec(20 + i, 33.11 + (i % 2) * 0.00001, -96.77, `sq${i}`)));
  const b = [rec(100, 33.19, -96.68, 'x'), rec(101, 33.19001, -96.68001, 'y')];
  const perArea = [...buildHotspots(a, 1), ...buildHotspots(b, 1)];
  assert.equal(perArea.length, 2); // each area keeps its best
  assert.equal(buildHotspots([...a, ...b], 1).length, 1); // the old combined cap would have dropped area B
});
