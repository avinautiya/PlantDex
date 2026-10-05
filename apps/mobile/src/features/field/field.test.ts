import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildHotspots, fmtDistance, matchSpecies, nearbyUrl, parseObservations, roundCoord, towards } from './nearby';
import { compass, isWindy, parseWind, windStrength, windUrl } from './wind';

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
