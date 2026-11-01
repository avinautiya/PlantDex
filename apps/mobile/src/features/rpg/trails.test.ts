import assert from 'node:assert/strict';
import test from 'node:test';
import { REGION_ORDER } from './encounter';
import { DELTA, MAPS, tileKey, walkable, type Scene } from './maps';
import { advance, afterBattle, choose, evalCond, newRun } from './script';
import { chooseStarter, newRpg } from './state';
import { TRAIL_LANDMARKS } from './trailContent';
import type { RpgState } from './types';

function play(scenes: Scene[], state: RpgState, context?: string) {
  const scene = scenes.find((s) => evalCond(s.when, state));
  assert.ok(scene);
  let run = newRun(scene.run, context);
  for (let i = 0; i < 200; i++) {
    const out = advance(run, state);
    state = out.s; run = out.run;
    if (out.step.t === 'done') return state;
    if (out.step.t === 'choice') run = choose(run, 0);
    if (out.step.t === 'battle') run = afterBattle(run, true);
  }
  throw new Error('Trail script failed to terminate');
}

test('discovery trails: every habitat has a reachable landmark, camp, optional trial and two caches', () => {
  for (const id of REGION_ORDER) {
    const m = MAPS[id], landmark = TRAIL_LANDMARKS[id];
    const npc = m.entities.find((e) => e.id === landmark.npc);
    assert.ok(npc, `${id} side-quest host`);
    for (const p of landmark.props) assert.ok(m.interact.some((i) => i.scenes.length && i.scenes.some((s) => s.run.length) && m.tiles[i.y][i.x] === p.tile), `${id} props`);
    assert.ok(m.interact.some((i) => m.tiles[i.y][i.x] === 'Z'), `${id} rest camp`);
    const trial = m.entities.find((e) => e.id === `trail-trial-${id}`);
    assert.ok(trial && trial.kind === 'npc', `${id} trial is voluntary`);
    const caches = m.interact.filter((i) => i.scenes.some((s) => s.when && 'flag' in s.when && s.when.flag.startsWith(`trail_cache:${id}:`)));
    assert.ok(caches.length >= 2, `${id} has at least two caches`);

    const opened = new Set<string>();
    m.tiles.forEach((row, y) => [...row].forEach((c, x) => { if ('vbwXC'.includes(c)) opened.add(tileKey(id, x, y)); }));
    const blocked = new Set(m.entities.filter((e) => !e.visible).map((e) => `${e.x},${e.y}`));
    const queue = [m.spawn], seen = new Set([`${m.spawn.x},${m.spawn.y}`]);
    while (queue.length) {
      const at = queue.shift()!;
      for (const [dx, dy] of Object.values(DELTA)) {
        const x = at.x + dx, y = at.y + dy, k = `${x},${y}`;
        if (!seen.has(k) && !blocked.has(k) && walkable(m, x, y, opened)) { seen.add(k); queue.push({ x, y }); }
      }
    }
    for (const at of [npc, trial, ...caches]) assert.ok(Object.values(DELTA).some(([dx, dy]) => seen.has(`${at.x + dx},${at.y + dy}`)), `${id} detour is reachable`);
  }
});

test('discovery trails: caches and trial prizes cannot be claimed twice', () => {
  for (const id of REGION_ORDER) {
    const m = MAPS[id];
    const cache = m.interact.find((i) => i.scenes.some((s) => s.when && 'flag' in s.when && s.when.flag.startsWith(`trail_cache:${id}:`)))!;
    const initial = chooseStarter(newRpg(), 'bluebonnet');
    const looted = play(cache.scenes, initial, tileKey(id, cache.x, cache.y));
    assert.ok(looted.seeds > initial.seeds || (looted.items.nectar ?? 0) > 0);
    assert.ok(looted.opened.includes(tileKey(id, cache.x, cache.y)));
    assert.deepEqual(play(cache.scenes, looted), looted);

    const trial = m.entities.find((e) => e.id === `trail-trial-${id}`)!;
    const won = play(trial.scenes, initial);
    assert.ok(won.flags[`trail_trial:${id}`] && won.dew > 0 && won.items.nectar === 1);
    assert.deepEqual(play(trial.scenes, won), won);
  }
});
