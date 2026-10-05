import type { Battle } from './battle';
import { REGIONS, REGION_ORDER, BLIGHT_NEEDED, type Region } from './encounter';
import { maxHpOf, speciesOf, xpNeeded } from './stats';
import { xpFor } from './battle';
import { MAPS } from './maps';
import type { Companion, Dir, RegionId, RpgState } from './types';

export const START_POS = { map: 'seedhaven', x: 10, y: 8, dir: 'down' as Dir };
export const PARTY_MAX = 3;
export const STARTERS = ['bluebonnet', 'liveoak', 'bluestem'] as const;

export const newRpg = (): RpgState => ({
  started: false, party: [], roster: [], pos: { ...START_POS }, blight: {}, restored: [], saved: [], trainers: [], seen: [], seeds: 0, wins: [], steps: 0, finished: false, uidSeq: 1,
});

const uniq = (list: string[], add: string[]) => [...list, ...add.filter((x) => !list.includes(x))];

function mint(s: RpgState, speciesId: string, level: number): { s: RpgState; c: Companion } {
  const c: Companion = { uid: `c${s.uidSeq}`, speciesId, level, xp: 0, hp: maxHpOf(speciesId, level) };
  return { s: { ...s, uidSeq: s.uidSeq + 1 }, c };
}

export const owns = (s: RpgState, speciesId: string) => s.roster.some((c) => c.speciesId === speciesId);
export const ownedSet = (s: RpgState) => new Set(s.roster.map((c) => c.speciesId));

export function chooseStarter(s: RpgState, speciesId: string): RpgState {
  const m = mint(s, speciesId, 5);
  return { ...m.s, started: true, roster: [m.c], party: [m.c.uid], seen: uniq(m.s.seen, [speciesId]) };
}

/** Adds a befriended plant. A second copy of a species becomes a seed pack instead. */
export function befriend(s: RpgState, speciesId: string, level: number, now: number): { state: RpgState; joined: boolean; inParty: boolean } {
  const base = { ...s, seen: uniq(s.seen, [speciesId]), wins: [...s.wins, { at: now }] };
  if (owns(s, speciesId)) return { state: { ...base, seeds: s.seeds + 1 }, joined: false, inParty: false };
  const m = mint(base, speciesId, level);
  const inParty = m.s.party.length < PARTY_MAX;
  return { state: { ...m.s, roster: [...m.s.roster, m.c], party: inParty ? [...m.s.party, m.c.uid] : m.s.party }, joined: true, inParty };
}

export const healAll = (s: RpgState): RpgState => ({ ...s, roster: s.roster.map((c) => ({ ...c, hp: maxHpOf(c.speciesId, c.level) })) });
export const grantSeed = (s: RpgState, n = 1): RpgState => ({ ...s, seeds: s.seeds + n });

export function setParty(s: RpgState, uids: string[]): RpgState {
  const valid = uids.filter((u, i) => s.roster.some((c) => c.uid === u) && uids.indexOf(u) === i).slice(0, PARTY_MAX);
  return valid.length > 0 ? { ...s, party: valid } : s;
}

export type Gain = { uid: string; xp: number; levels: number };
function grow(c: Companion, xp: number): { c: Companion; levels: number } {
  let level = c.level, total = c.xp + xp, levels = 0;
  while (total >= xpNeeded(level)) { total -= xpNeeded(level); level++; levels++; }
  const maxHp = maxHpOf(c.speciesId, level);
  return { c: { ...c, level, xp: total, hp: Math.min(maxHp, c.hp + levels * 5) }, levels };
}

export type Reward = { state: RpgState; gains: Gain[]; xp: number; savedSpecies?: string; regionRestored?: RegionId; finished?: boolean };

/** Apply a finished battle: carry HP back, award XP, count blight, mark trainers and bosses. */
export function applyBattle(s: RpgState, b: Battle, ctx: { region: RegionId | null; trainerId?: string; bossRegion?: RegionId }, now: number): Reward {
  const hpOf = Object.fromEntries(b.allies.map((a) => [a.uid, a.hp]));
  let state: RpgState = { ...s, roster: s.roster.map((c) => (c.uid in hpOf ? { ...c, hp: hpOf[c.uid] } : c)), seeds: b.seeds };
  if (b.phase !== 'won') return { state, gains: [], xp: 0 };

  const xp = xpFor(b);
  const share = Math.max(1, Math.round(xp / Math.max(1, b.participants.length)));
  const gains: Gain[] = [];
  state = { ...state, roster: state.roster.map((c) => { if (!b.participants.includes(c.uid)) return c; const g = grow(c, share); gains.push({ uid: c.uid, xp: share, levels: g.levels }); return g.c; }) };
  state = { ...state, wins: [...state.wins, { at: now }], seen: uniq(state.seen, b.foes.map((f) => f.speciesId)) };

  const out: Reward = { state, gains, xp };
  if (ctx.trainerId && !state.trainers.includes(ctx.trainerId)) state = { ...state, trainers: [...state.trainers, ctx.trainerId] };
  if (!b.friendly && !b.boss && ctx.region) state = { ...state, blight: { ...state.blight, [ctx.region]: (state.blight[ctx.region] ?? 0) + 1 } };
  if (b.boss && ctx.bossRegion && !state.restored.includes(ctx.bossRegion)) {
    const region: Region = REGIONS[ctx.bossRegion];
    state = { ...state, restored: [...state.restored, ctx.bossRegion], saved: uniq(state.saved, [region.guardian]), seen: uniq(state.seen, [region.guardian]) };
    out.regionRestored = ctx.bossRegion; out.savedSpecies = region.guardian;
    if (REGION_ORDER.every((r) => state.restored.includes(r))) { state = { ...state, finished: true }; out.finished = true; }
  }
  out.state = state;
  return out;
}

/** Blight left to clear before a region's Blight Lord can be challenged. */
export const blightLeft = (s: RpgState, region: RegionId) => Math.max(0, BLIGHT_NEEDED - (s.blight[region] ?? 0));
export const unlockedRegion = (s: RpgState, region: RegionId) => { const need = REGIONS[region].requires; return need === null || s.restored.includes(need); };

/** Blackout: back to the hub with everyone healed. */
export const blackout = (s: RpgState): RpgState => ({ ...healAll(s), pos: { ...START_POS } });

export const SAVE_KEY = 'plantdex.rpg.v1';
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
    const strs = (v: unknown, valid: (x: string) => boolean) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && valid(x)) : []);
    const regions = strs(o.restored, (x) => REGION_IDS.includes(x as RegionId)) as RegionId[];
    const pos = o.pos && MAPS[o.pos.map] && DIRS.includes(o.pos.dir) && Number.isInteger(o.pos.x) && Number.isInteger(o.pos.y) ? o.pos : base.pos;
    const blight: RpgState['blight'] = {};
    for (const id of REGION_IDS) { const v = o.blight?.[id]; if (typeof v === 'number') blight[id] = num(v, 0, 0, 999); }
    return {
      ...base, started: true, roster, party: party.length ? party : [roster[0].uid], pos, blight, restored: regions,
      saved: strs(o.saved, (x) => !!speciesOf(x)), trainers: strs(o.trainers, () => true).slice(0, 50), seen: strs(o.seen, (x) => !!speciesOf(x)),
      seeds: num(o.seeds, 0, 0, 999), steps: num(o.steps, 0), finished: regions.length === REGION_IDS.length, uidSeq: num(o.uidSeq, roster.length + 1, 1),
      wins: (Array.isArray(o.wins) ? o.wins : []).filter((w) => w && typeof w.at === 'number').slice(-500).map((w) => ({ at: w.at })),
    };
  } catch { return null; }
}
