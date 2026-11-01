import assert from 'node:assert/strict';
import test from 'node:test';
import { advance, afterBattle, choose, evalCond, newRun } from './script';
import { chooseStarter, hasType, newRpg, sanitizeRpg } from './state';
import { PROLOGUE, SCENES } from './story';
import type { RpgState } from './types';

/** Exercise real first-matching scripts, resolving only player choices and fight results. */
function scene(id: string, initial: RpgState, choices: number[] = [], won = true) {
  const selected = SCENES[id]?.find((candidate) => evalCond(candidate.when, initial));
  assert.ok(selected, `scene ${id} is available`);
  let run = newRun(selected.run), state = initial, decision = 0, battles = 0;
  const lines: string[] = [];
  for (let step = 0; step < 500; step++) {
    const next = advance(run, state);
    run = next.run;
    state = next.s;
    if (next.step.t === 'done') return { state, battles, lines };
    if (next.step.t === 'say') lines.push(next.step.text);
    if (next.step.t === 'choice') run = choose(run, choices[decision++] ?? 0);
    if (next.step.t === 'battle') { battles++; run = afterBattle(run, won); }
    if (next.step.t === 'warp') state = { ...state, pos: { map: next.step.map, x: next.step.x, y: next.step.y, dir: next.step.dir } };
  }
  throw new Error(`scene ${id} did not terminate`);
}
const start = () => chooseStarter(newRpg(), 'bluebonnet');

test('prologue resume: restarting after either starter gift completes the tutorial without duplicate rewards', () => {
  const runPrologue = (initial: RpgState, stopAt?: 'prologue_seeds' | 'prologue_dew') => {
    let run = newRun(PROLOGUE), state = initial;
    for (let step = 0; step < 100; step++) {
      const next = advance(run, state);
      run = next.run;
      state = next.s;
      if (next.step.t === 'choice') run = choose(run, 1);
      if (next.step.t === 'warp') state = { ...state, pos: { map: next.step.map, x: next.step.x, y: next.step.y, dir: next.step.dir } };
      // Interrupt at the same visible reward message where the UI could be closed.
      if (stopAt && state.flags[stopAt]) {
        assert.equal(next.step.t, 'say', 'gift marker and payout occur before one UI boundary');
        return state;
      }
      if (next.step.t === 'done') return state;
    }
    throw new Error('prologue did not terminate');
  };
  for (const stopAt of ['prologue_seeds', 'prologue_dew'] as const) {
    const interrupted = runPrologue(start(), stopAt);
    assert.ok(interrupted.started && !interrupted.flags.prologue_done);
    assert.equal(interrupted.seeds, 2);
    assert.equal(interrupted.dew, stopAt === 'prologue_dew' ? 50 : 0);
    const reloaded = sanitizeRpg(JSON.parse(JSON.stringify(interrupted)));
    assert.ok(reloaded, 'interrupted saves remain loadable');
    const finished = runPrologue(reloaded);
    assert.ok(finished.flags.prologue_done && finished.flags.prologue_seeds && finished.flags.prologue_dew);
    assert.equal(finished.seeds, 2, 'starter seeds are not awarded twice');
    assert.equal(finished.dew, 50, 'starter dew is not awarded twice');
    assert.equal(finished.roster.length, 3);
    assert.ok(hasType(finished, 'ROOT') && hasType(finished, 'LEAF') && hasType(finished, 'BLOOM'));
    assert.equal(finished.quests.herbarium, 'active');
    assert.equal(finished.quests.vault, 'active');
    assert.equal(finished.pos.map, 'seedhaven');
    const replayed = runPrologue(finished);
    assert.equal(replayed.seeds, 2);
    assert.equal(replayed.dew, 50);
    assert.equal(replayed.roster.length, 3, 'ensureTypes never duplicates companions');
  }
});

test('echo puzzle: wrong order clears the attempt, correct order sings, reward survives reload once', () => {
  let s = scene('ori', start()).state;
  assert.equal(s.quests.forest_echo, 'active');
  s = scene('echo_leaf', s).state;
  assert.ok(!s.flags.echo_root_set && !s.flags.echo_leaf_set && !s.flags.echo_solved);
  s = scene('echo_root', s).state;
  assert.ok(s.flags.echo_root_set);
  s = scene('echo_bloom', s).state;
  assert.ok(!s.flags.echo_root_set && !s.flags.echo_leaf_set, 'flower before leaf resets both notes');
  for (const stone of ['echo_root', 'echo_leaf', 'echo_bloom']) s = scene(stone, s).state;
  assert.ok(s.flags.echo_solved);
  assert.equal(s.dew, 0, 'ringing stones never farms currency');
  assert.deepEqual(scene('echo_root', s).state, s, 'solved stones remain solved');
  s = scene('ori', s).state;
  assert.ok(s.flags.echo_reward);
  assert.equal(s.quests.forest_echo, 'done');
  assert.equal(s.dew, 100);
  assert.equal(s.roster.filter((p) => p.speciesId === 'frostweed').length, 1);
  const reloaded = sanitizeRpg(JSON.parse(JSON.stringify(s)));
  assert.ok(reloaded);
  assert.deepEqual(scene('ori', reloaded).state, reloaded);
});

test('bee rescue: exploration can start the quest, choices differ, and a colony pays once', () => {
  const found = scene('bee_cache', start()).state;
  assert.ok(found.flags.bee_cache_found);
  assert.equal(found.quests.bee_rescue, 'active', 'finding the box before Marnie still works');
  assert.deepEqual(scene('bee_cache', found).state, found);
  const meadow = scene('marnie', found, [0]).state;
  const village = scene('marnie', found, [1]).state;
  assert.ok(meadow.flags.bees_meadow && !meadow.flags.bees_village);
  assert.ok(meadow.roster.some((p) => p.speciesId === 'beebalm'));
  assert.ok(village.flags.bees_village && !village.flags.bees_meadow);
  assert.equal(village.items.nectar, 3);
  assert.equal(village.seeds, 2);
  assert.equal(meadow.quests.bee_rescue, 'done');
  assert.equal(village.quests.bee_rescue, 'done');
  assert.deepEqual(scene('marnie', meadow).state, meadow);
  assert.deepEqual(scene('marnie', village).state, village);
});

test('river letter: family/public choices change the Mayor scene and guard both hand-in rewards', () => {
  const found = scene('bottle_letter', start()).state;
  const publicLetter = scene('villager1', found, [0]).state;
  const privateLetter = scene('villager1', found, [1]).state;
  assert.ok(publicLetter.flags.letter_public && !publicLetter.flags.letter_private);
  assert.ok(privateLetter.flags.letter_private && !privateLetter.flags.letter_public);
  assert.equal(publicLetter.items.nectar, 2);
  assert.deepEqual(scene('villager1', publicLetter).state, publicLetter);
  const publicMeeting = scene('nursery_enter', publicLetter);
  const privateMeeting = scene('nursery_enter', privateLetter);
  assert.ok(publicMeeting.lines.some((line) => line.includes('library door')));
  assert.ok(!privateMeeting.lines.some((line) => line.includes('library door')));
  const delivered = scene('nell', publicLetter).state;
  assert.equal(delivered.quests.river_letter, 'done');
  assert.equal(delivered.roster.filter((p) => p.speciesId === 'starhibiscus').length, 1);
  assert.deepEqual(scene('nell', delivered).state, delivered);
});

test('rooftop garden: declining or lacking seeds costs nothing; planting consumes two packs once', () => {
  const base = scene('tansy', start()).state;
  assert.equal(base.quests.rooftop, 'active');
  assert.deepEqual(scene('roof_garden', base).state, base);
  const supplied = { ...base, seeds: 5 };
  assert.deepEqual(scene('roof_garden', supplied, [1]).state, supplied);
  const planted = scene('roof_garden', supplied, [0]).state;
  assert.equal(planted.seeds, 3);
  assert.ok(planted.flags.roof_planted);
  assert.deepEqual(scene('roof_garden', planted).state, planted);
  const complete = scene('tansy', planted).state;
  assert.equal(complete.quests.rooftop, 'done');
  assert.equal(complete.roster.filter((p) => p.speciesId === 'winecup').length, 1);
  assert.deepEqual(scene('tansy', complete).state, complete);
});

test('Mayor: completed boss cannot fight again or duplicate the guardian seed reward', () => {
  const failed = scene('mayor', start(), [], false);
  assert.equal(failed.battles, 1);
  assert.ok(!failed.state.flags.nursery_done && !failed.state.items.seed_liveoak);
  const won = scene('mayor', failed.state);
  assert.equal(won.battles, 1);
  assert.ok(won.state.flags.nursery_done && won.state.flags.ch4_done);
  assert.equal(won.state.items.seed_liveoak, 1);
  assert.ok(won.state.restored.includes('town'));
  const again = scene('mayor', won.state);
  assert.equal(again.battles, 0);
  assert.deepEqual(again.state, won.state);
});

test('finale: both decisions reach a valid ending, reflect side stories, and never repeat the prize', () => {
  const base = { ...start(), flags: { bram_helps: true as const, bees_village: true as const, roof_planted: true as const, letter_delivered: true as const } };
  const saved = scene('heart', base, [0]);
  const stopped = scene('heart', base, [1]);
  for (const ending of [saved, stopped]) {
    assert.equal(ending.battles, 1);
    assert.ok(ending.state.flags.heart_down && ending.state.finished);
    assert.equal(ending.state.quests.vault, 'done');
    assert.equal(ending.state.pos.map, 'seedhaven');
    assert.equal(ending.state.dew, 500);
    assert.ok(ending.lines.some((line) => line.includes('bees made it home')));
    assert.ok(ending.lines.some((line) => line.includes('Soup on the roof')));
    assert.ok(ending.lines.some((line) => line.includes('Lark is coming home')));
    assert.equal(scene('heart', ending.state).battles, 0);
    assert.deepEqual(scene('heart', ending.state).state, ending.state);
  }
  assert.ok(saved.state.flags.heart_saved && !saved.state.flags.heart_stopped);
  assert.ok(saved.state.roster.some((p) => p.speciesId === 'redbud'));
  assert.ok(saved.lines.some((line) => line.includes('tiniest knocking sound')));
  assert.ok(stopped.state.flags.heart_stopped && !stopped.state.flags.heart_saved);
  assert.ok(!stopped.state.roster.some((p) => p.speciesId === 'redbud'));
  assert.ok(!stopped.lines.some((line) => line.includes('tiniest knocking sound')));
});

test('finale retry: losing lets the player change their decision without mixing both endings', () => {
  const failedRescue = scene('heart', start(), [0], false).state;
  assert.ok(failedRescue.flags.heart_saved && !failedRescue.finished);
  const stopInstead = scene('heart', failedRescue, [1]).state;
  assert.ok(stopInstead.finished && stopInstead.flags.heart_stopped);
  assert.ok(!stopInstead.flags.heart_saved);
  assert.ok(!stopInstead.roster.some((p) => p.speciesId === 'redbud'));

  const failedStop = scene('heart', start(), [1], false).state;
  const rescueInstead = scene('heart', failedStop, [0]).state;
  assert.ok(rescueInstead.finished && rescueInstead.flags.heart_saved);
  assert.ok(!rescueInstead.flags.heart_stopped);
  assert.ok(rescueInstead.roster.some((p) => p.speciesId === 'redbud'));
});
