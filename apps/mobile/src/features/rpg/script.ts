import { itemName } from './items';
import { QUESTS } from './quests';
import { REGIONS } from './encounter';
import { ensureTypes, giveItem, healAll, hasType, itemCount, joinStory, openTile, owns, restoreRegion, setFlag, setQuest, takeItem, clearFlag, allRestored } from './state';
import { speciesOf } from './stats';
import type { Dir, RegionId, RpgState, Type } from './types';

/**
 * Story scripting. Scenes are plain data (arrays of commands), so adding story needs no engine code.
 * `advance` runs state-only commands itself and stops at anything the UI must show or ask.
 */
export type Cond =
  | { flag: string } | { not: string } | { all: Cond[] } | { any: Cond[] }
  | { item: string; n?: number } | { quest: string; is: 'active' | 'done' | 'none' }
  | { blight: RegionId; min: number } | { hasType: Type } | { owns: string } | { restored: RegionId }
  | { wildflowers: number } | { allRestored: true }
  /** At least this many different species befriended. */
  | { species: number };

export type BattleCmd = { c: 'battle'; name: string; foes: { speciesId: string; level: number }[]; boss?: boolean; friendly?: boolean; region?: RegionId; win?: Cmd[]; lose?: Cmd[]; trainerId?: string };
export type Cmd =
  | { c: 'say'; who: string; text: string }
  | { c: 'choice'; who?: string; prompt: string; options: { label: string; then: Cmd[] }[] }
  | { c: 'set'; flag: string } | { c: 'clear'; flag: string }
  | { c: 'give'; item: string; n?: number } | { c: 'take'; item: string; n?: number } | { c: 'dew'; n: number }
  | { c: 'quest'; id: string; is: 'active' | 'done' }
  | BattleCmd
  | { c: 'warp'; map: string; x: number; y: number; dir?: Dir }
  | { c: 'heal' } | { c: 'join'; speciesId: string; level: number } | { c: 'ensureTypes' }
  | { c: 'title'; text: string; sub?: string; chapter?: number }
  | { c: 'if'; cond: Cond; then: Cmd[]; else?: Cmd[] }
  | { c: 'restore'; region: RegionId }
  | { c: 'shop'; stock: { item: string; price: number }[] }
  /** Open the tile being interacted with, or an explicit "map:x,y". */
  | { c: 'open'; key?: string }
  | { c: 'finish' };

export function evalCond(cond: Cond | undefined, s: RpgState): boolean {
  if (!cond) return true;
  if ('flag' in cond) return !!s.flags[cond.flag];
  if ('not' in cond) return !s.flags[cond.not];
  if ('all' in cond) return cond.all.every((c) => evalCond(c, s));
  if ('any' in cond) return cond.any.some((c) => evalCond(c, s));
  if ('item' in cond) return itemCount(s, cond.item) >= (cond.n ?? 1);
  if ('quest' in cond) return cond.is === 'none' ? !s.quests[cond.quest] : s.quests[cond.quest] === cond.is;
  if ('blight' in cond) return (s.blight[cond.blight] ?? 0) >= cond.min;
  if ('hasType' in cond) return hasType(s, cond.hasType);
  if ('owns' in cond) return owns(s, cond.owns);
  if ('restored' in cond) return s.restored.includes(cond.restored);
  if ('wildflowers' in cond) return s.roster.filter((c) => speciesOf(c.speciesId).form === 'wildflower').length >= cond.wildflowers;
  if ('allRestored' in cond) return allRestored(s);
  if ('species' in cond) return new Set(s.roster.map((c) => c.speciesId)).size >= cond.species;
  return false;
}

export type Run = { queue: Cmd[]; pending?: Cmd; ctxKey?: string };
export type Step =
  | { t: 'say'; who: string; text: string }
  | { t: 'choice'; who?: string; prompt: string; options: string[] }
  | { t: 'battle'; cmd: BattleCmd }
  | { t: 'warp'; map: string; x: number; y: number; dir: Dir }
  | { t: 'title'; text: string; sub?: string }
  | { t: 'shop'; stock: { item: string; price: number }[] }
  | { t: 'done' };

export const newRun = (script: Cmd[], ctxKey?: string): Run => ({ queue: [...script], ctxKey });

const note = (text: string): Step => ({ t: 'say', who: '', text });

/** Run until the UI is needed. State changes are applied as they are reached. */
export function advance(run: Run, s: RpgState): { run: Run; s: RpgState; step: Step } {
  let queue = [...run.queue];
  let state = s;
  while (queue.length) {
    const cmd = queue.shift() as Cmd;
    switch (cmd.c) {
      case 'say': return { run: { ...run, queue }, s: state, step: { t: 'say', who: cmd.who, text: cmd.text } };
      case 'choice': return { run: { ...run, queue, pending: cmd }, s: state, step: { t: 'choice', who: cmd.who, prompt: cmd.prompt, options: cmd.options.map((o) => o.label) } };
      case 'battle': return { run: { ...run, queue, pending: cmd }, s: state, step: { t: 'battle', cmd } };
      case 'warp': return { run: { ...run, queue }, s: state, step: { t: 'warp', map: cmd.map, x: cmd.x, y: cmd.y, dir: cmd.dir ?? 'down' } };
      case 'title': state = { ...state, chapter: cmd.chapter ?? state.chapter }; return { run: { ...run, queue }, s: state, step: { t: 'title', text: cmd.text, sub: cmd.sub } };
      case 'shop': return { run: { ...run, queue }, s: state, step: { t: 'shop', stock: cmd.stock } };
      case 'if': queue = [...(evalCond(cmd.cond, state) ? cmd.then : cmd.else ?? []), ...queue]; break;
      case 'set': state = setFlag(state, cmd.flag); break;
      case 'clear': state = clearFlag(state, cmd.flag); break;
      case 'take': state = takeItem(state, cmd.item, cmd.n ?? 1); break;
      case 'heal': state = healAll(state); break;
      case 'open': state = openTile(state, cmd.key ?? run.ctxKey ?? ''); break;
      case 'finish': state = { ...state, finished: true }; break;
      case 'give': state = giveItem(state, cmd.item, cmd.n ?? 1); return { run: { ...run, queue }, s: state, step: note(`Received ${itemName(cmd.item)}${(cmd.n ?? 1) > 1 ? ` x${cmd.n}` : ''}.`) };
      case 'dew': state = { ...state, dew: state.dew + cmd.n }; return { run: { ...run, queue }, s: state, step: note(`+${cmd.n} dew.`) };
      case 'join': state = joinStory(state, cmd.speciesId, cmd.level); return { run: { ...run, queue }, s: state, step: note(`${speciesOf(cmd.speciesId).common} joined you!`) };
      case 'ensureTypes': { const r = ensureTypes(state); state = r.state; if (r.joined.length) return { run: { ...run, queue }, s: state, step: note(`${r.joined.map((id) => speciesOf(id).common).join(' and ')} joined you!`) }; break; }
      case 'quest': {
        const before = state.quests[cmd.id];
        state = setQuest(state, cmd.id, cmd.is);
        if (before === cmd.is || before === 'done') break;
        return { run: { ...run, queue }, s: state, step: note(cmd.is === 'active' ? `New quest: ${QUESTS[cmd.id]?.title ?? cmd.id}` : `Quest complete: ${QUESTS[cmd.id]?.title ?? cmd.id}`) };
      }
      case 'restore': {
        const was = state.restored.includes(cmd.region);
        state = restoreRegion(state, cmd.region);
        if (!was) return { run: { ...run, queue }, s: state, step: note(`${REGIONS[cmd.region].title} is restored! ${speciesOf(REGIONS[cmd.region].guardian).common} is saved.`) };
        break;
      }
    }
  }
  return { run: { ...run, queue }, s: state, step: { t: 'done' } };
}

/** Resolve a pending choice. */
export function choose(run: Run, index: number): Run {
  const p = run.pending;
  if (!p || p.c !== 'choice') return run;
  return { ...run, pending: undefined, queue: [...(p.options[index]?.then ?? []), ...run.queue] };
}
/** Resolve a pending battle with its win or lose branch. */
export function afterBattle(run: Run, won: boolean): Run {
  const p = run.pending;
  if (!p || p.c !== 'battle') return run;
  return { ...run, pending: undefined, queue: [...((won ? p.win : p.lose) ?? []), ...run.queue] };
}
