import type { Battle } from './battle';
import { xpFor } from './battle';
import { REGIONS, REGION_ORDER, blightNeeded } from './encounter';
import { MAPS } from './maps';
import { isBloomed, maxHpOf, speciesOf, typeOf, xpNeeded } from './stats';
import type { Companion, Difficulty, Dir, QuestState, RegionId, RpgState, Type } from './types';

export const START_POS = { map: 'seedhaven', x: 12, y: 12, dir: 'down' as Dir };
export const PARTY_MAX = 3;
export const STARTERS = ['bluebonnet', 'liveoak', 'bluestem'] as const;
const TYPE_DEFAULT: Record<Type, string> = { ROOT: 'liveoak', BLOOM: 'bluebonnet', LEAF: 'bluestem' };

export const newRpg = (): RpgState => ({
  started: false, party: [], roster: [], pos: { ...START_POS }, blight: {}, restored: [], saved: [], trainers: [], seen: [], seeds: 0, dew: 0,
  items: {}, flags: {}, quests: {}, opened: [], chapter: 0, difficulty: 'normal', wins: [], steps: 0, finished: false, uidSeq: 1,
});

const uniq = (list: string[], add: string[]) => [...list, ...add.filter((x) => !list.includes(x))];

function mint(s: RpgState, speciesId: string, level: number): { s: RpgState; c: Companion } {
  const c: Companion = { uid: `c${s.uidSeq}`, speciesId, level, xp: 0, hp: maxHpOf(speciesId, level) };
  return { s: { ...s, uidSeq: s.uidSeq + 1 }, c };
}

export const owns = (s: RpgState, speciesId: string) => s.roster.some((c) => c.speciesId === speciesId);
export const ownedSet = (s: RpgState) => new Set(s.roster.map((c) => c.speciesId));
export const hasType = (s: RpgState, t: Type) => s.roster.some((c) => typeOf(c.speciesId) === t);

export function chooseStarter(s: RpgState, speciesId: string, difficulty: Difficulty = 'normal'): RpgState {
  const m = mint(s, speciesId, 5);
  return { ...m.s, difficulty, started: true, roster: [m.c], party: [m.c.uid], seen: uniq(m.s.seen, [speciesId]) };
}

/** Adds a befriended plant. A second copy of a species becomes a seed pack instead. */
export function befriend(s: RpgState, speciesId: string, level: number, now: number): { state: RpgState; joined: boolean; inParty: boolean } {
  const base = { ...s, seen: uniq(s.seen, [speciesId]), wins: [...s.wins, { at: now }] };
  if (owns(s, speciesId)) return { state: { ...base, seeds: s.seeds + 1 }, joined: false, inParty: false };
  const m = mint(base, speciesId, level);
  const inParty = m.s.party.length < PARTY_MAX;
  return { state: { ...m.s, roster: [...m.s.roster, m.c], party: inParty ? [...m.s.party, m.c.uid] : m.s.party }, joined: true, inParty };
}

/** A story gift: joins without counting as a win. */
export function joinStory(s: RpgState, speciesId: string, level: number): RpgState {
  if (owns(s, speciesId)) return { ...s, seen: uniq(s.seen, [speciesId]) };
  const m = mint({ ...s, seen: uniq(s.seen, [speciesId]) }, speciesId, level);
  return { ...m.s, roster: [...m.s.roster, m.c], party: m.s.party.length < PARTY_MAX ? [...m.s.party, m.c.uid] : m.s.party };
}

/** Makes sure the player owns a ROOT, a LEAF and a BLOOM plant (needed to clear overworld obstacles). */
export function ensureTypes(s: RpgState): { state: RpgState; joined: string[] } {
  const level = Math.max(4, Math.round(s.roster.reduce((n, c) => n + c.level, 0) / Math.max(1, s.roster.length)));
  let state = s; const joined: string[] = [];
  (['ROOT', 'BLOOM', 'LEAF'] as Type[]).forEach((t) => { if (!hasType(state, t)) { state = joinStory(state, TYPE_DEFAULT[t], level); joined.push(TYPE_DEFAULT[t]); } });
  return { state, joined };
}

export const healAll = (s: RpgState): RpgState => ({ ...s, roster: s.roster.map((c) => ({ ...c, hp: maxHpOf(c.speciesId, c.level) })) });
export const grantSeed = (s: RpgState, n = 1): RpgState => ({ ...s, seeds: s.seeds + n });

export const itemCount = (s: RpgState, id: string) => (id === 'seed' ? s.seeds : s.items[id] ?? 0);
export function giveItem(s: RpgState, id: string, n = 1): RpgState {
  return id === 'seed' ? { ...s, seeds: s.seeds + n } : { ...s, items: { ...s.items, [id]: (s.items[id] ?? 0) + n } };
}
export function takeItem(s: RpgState, id: string, n = 1): RpgState {
  return id === 'seed' ? { ...s, seeds: Math.max(0, s.seeds - n) } : { ...s, items: { ...s.items, [id]: Math.max(0, (s.items[id] ?? 0) - n) } };
}
export const setFlag = (s: RpgState, f: string): RpgState => (s.flags[f] ? s : { ...s, flags: { ...s.flags, [f]: true } });
export const clearFlag = (s: RpgState, f: string): RpgState => { if (!s.flags[f]) return s; const { [f]: _gone, ...rest } = s.flags; return { ...s, flags: rest }; };
export const setQuest = (s: RpgState, id: string, q: QuestState): RpgState => (s.quests[id] === 'done' ? s : { ...s, quests: { ...s.quests, [id]: q } });
export const openKey = (map: string, x: number, y: number) => `${map}:${x},${y}`;
export const openTile = (s: RpgState, key: string): RpgState => (s.opened.includes(key) ? s : { ...s, opened: [...s.opened, key] });
export const spendDew = (s: RpgState, n: number): RpgState | null => (s.dew >= n ? { ...s, dew: s.dew - n } : null);

export function setParty(s: RpgState, uids: string[]): RpgState {
  const valid = uids.filter((u, i) => s.roster.some((c) => c.uid === u) && uids.indexOf(u) === i).slice(0, PARTY_MAX);
  return valid.length > 0 ? { ...s, party: valid } : s;
}

export type Gain = { uid: string; xp: number; levels: number; bloomed: boolean };
function grow(c: Companion, xp: number): { c: Companion; levels: number; bloomed: boolean } {
  let level = c.level, total = c.xp + xp, levels = 0;
  while (total >= xpNeeded(level)) { total -= xpNeeded(level); level++; levels++; }
  const maxHp = maxHpOf(c.speciesId, level);
  return { c: { ...c, level, xp: total, hp: Math.min(maxHp, c.hp + levels * 5) }, levels, bloomed: !isBloomed(c.speciesId, c.level) && isBloomed(c.speciesId, level) };
}

export type Reward = { state: RpgState; gains: Gain[]; xp: number; dew: number };

/** Dew earned: more for tougher foes and bosses, little for friendly sparring. */
export const dewFor = (b: Battle) => Math.round(b.foes.reduce((n, f) => n + f.level * (b.boss ? 9 : b.friendly ? 1 : 3), 0));

/** Apply a finished battle: carry HP and items back, award XP and dew, count Blight, mark trainers. */
export function applyBattle(s: RpgState, b: Battle, ctx: { region: RegionId | null; trainerId?: string }, now: number): Reward {
  const hpOf = Object.fromEntries(b.allies.map((a) => [a.uid, a.hp]));
  let state: RpgState = { ...s, roster: s.roster.map((c) => (c.uid in hpOf ? { ...c, hp: hpOf[c.uid] } : c)), seeds: b.seeds, items: { ...s.items, nectar: b.nectar } };
  if (b.phase !== 'won') return { state, gains: [], xp: 0, dew: 0 };

  const xp = xpFor(b), dew = dewFor(b);
  const share = Math.max(1, Math.round(xp / Math.max(1, b.participants.length)));
  const gains: Gain[] = [];
  state = { ...state, dew: state.dew + dew, roster: state.roster.map((c) => { if (!b.participants.includes(c.uid)) return c; const g = grow(c, share); gains.push({ uid: c.uid, xp: share, levels: g.levels, bloomed: g.bloomed }); return g.c; }) };
  state = { ...state, wins: [...state.wins, { at: now }], seen: uniq(state.seen, b.foes.map((f) => f.speciesId)) };
  if (ctx.trainerId && !state.trainers.includes(ctx.trainerId)) state = { ...state, trainers: [...state.trainers, ctx.trainerId] };
  if (!b.friendly && !b.boss && ctx.region) state = { ...state, blight: { ...state.blight, [ctx.region]: (state.blight[ctx.region] ?? 0) + 1 } };
  return { state, gains, xp, dew };
}

/** A Blight Lord falls: the habitat is restored and its guardian species is saved. */
export function restoreRegion(s: RpgState, region: RegionId): RpgState {
  if (s.restored.includes(region)) return s;
  const guardian = REGIONS[region].guardian;
  return { ...s, restored: [...s.restored, region], saved: uniq(s.saved, [guardian]), seen: uniq(s.seen, [guardian]) };
}
export const allRestored = (s: RpgState) => REGION_ORDER.every((r) => s.restored.includes(r));

/** Blight left to clear before a region's Blight Lord can be challenged. */
export const blightLeft = (s: RpgState, region: RegionId) => Math.max(0, blightNeeded(region) - (s.blight[region] ?? 0));

/** Blackout: back to the hub with everyone healed. */
export const blackout = (s: RpgState): RpgState => ({ ...healAll(s), pos: { ...START_POS } });

export const SAVE_KEY = 'plantdex.rpg.v2';
const DIRS: Dir[] = ['up', 'down', 'left', 'right'];
const REGION_IDS: RegionId[] = ['prairie', 'timbers', 'creek', 'town'];

/** Turn untrusted saved JSON into a valid state, or null. Never throws. */
export function sanitizeRpg(raw: unknown): RpgState | null {
  try {
    const o = raw as Partial<RpgState> | null;
    if (!o || typeof o !== 'object' || o.started !== true || !Array.isArray(o.roster)) return null;
    const base = newRpg();
    const num = (n: unknown, d: number, lo = 0, hi = 1e9) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.floor(n))) : d);
    const roster: Companion[] = [];
    for (const c of o.roster as Companion[]) {
      if (!c || typeof c.uid !== 'string' || typeof c.speciesId !== 'string' || !speciesOf(c.speciesId) || roster.some((x) => x.uid === c.uid || x.speciesId === c.speciesId)) continue;
      const level = num(c.level, 1, 1, 99);
      roster.push({ uid: c.uid, speciesId: c.speciesId, level, xp: num(c.xp, 0, 0, 1e6), hp: num(c.hp, 1, 0, maxHpOf(c.speciesId, level)) });
    }
    if (roster.length === 0) return null;
    const party = (Array.isArray(o.party) ? o.party : []).filter((u, i, a) => roster.some((c) => c.uid === u) && a.indexOf(u) === i).slice(0, PARTY_MAX);
    const strs = (v: unknown, valid: (x: string) => boolean) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length < 80 && valid(x)) : []);
    const regions = strs(o.restored, (x) => REGION_IDS.includes(x as RegionId)) as RegionId[];
    const pos = o.pos && MAPS[o.pos.map] && DIRS.includes(o.pos.dir) && Number.isInteger(o.pos.x) && Number.isInteger(o.pos.y) ? o.pos : base.pos;
    const blight: RpgState['blight'] = {};
    for (const id of REGION_IDS) { const v = o.blight?.[id]; if (typeof v === 'number') blight[id] = num(v, 0, 0, 999); }
    const items: Record<string, number> = {};
    if (o.items && typeof o.items === 'object') for (const [k, v] of Object.entries(o.items)) if (k.length < 40 && typeof v === 'number') items[k] = num(v, 0, 0, 999);
    const flags: Record<string, true> = {};
    if (o.flags && typeof o.flags === 'object') for (const [k, v] of Object.entries(o.flags)) if (k.length < 60 && v === true) flags[k] = true;
    const quests: Record<string, QuestState> = {};
    if (o.quests && typeof o.quests === 'object') for (const [k, v] of Object.entries(o.quests)) if (k.length < 40 && (v === 'active' || v === 'done')) quests[k] = v;
    return {
      ...base, started: true, roster, party: party.length ? party : [roster[0].uid], pos, blight, restored: regions,
      saved: strs(o.saved, (x) => !!speciesOf(x)), trainers: strs(o.trainers, () => true).slice(0, 80), seen: strs(o.seen, (x) => !!speciesOf(x)),
      seeds: num(o.seeds, 0, 0, 999), dew: num(o.dew, 0, 0, 99999), items, flags, quests, opened: strs(o.opened, () => true).slice(0, 400), chapter: num(o.chapter, 0, 0, 20), difficulty: o.difficulty === 'easy' || o.difficulty === 'hard' ? o.difficulty : 'normal',
      steps: num(o.steps, 0), finished: o.finished === true, uidSeq: num(o.uidSeq, roster.length + 1, 1),
      wins: (Array.isArray(o.wins) ? o.wins : []).filter((w) => w && typeof w.at === 'number').slice(-500).map((w) => ({ at: w.at })),
    };
  } catch { return null; }
}
