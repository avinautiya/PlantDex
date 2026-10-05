import { SPECIES, type Species } from '../dex/species';

/** Field rank, earned only from real logs, community-confirmed IDs, quests and walking. */
const TITLES: [number, string][] = [[1, 'SEEDLING'], [3, 'SPROUT'], [6, 'TRAILBLAZER'], [10, 'RANGER'], [15, 'NATURALIST'], [21, 'BOTANIST']];
/** XP needed to go from level n to n + 1. */
export const xpForLevel = (n: number) => 60 + 40 * n;

export type FieldLevel = { level: number; title: string; into: number; need: number; progress: number };
export function fieldLevel(xp: number): FieldLevel {
  let level = 1, left = Math.max(0, Math.floor(xp));
  while (left >= xpForLevel(level)) { left -= xpForLevel(level); level++; }
  const title = [...TITLES].reverse().find(([min]) => level >= min)?.[1] ?? 'SEEDLING';
  return { level, title, into: left, need: xpForLevel(level), progress: left / xpForLevel(level) };
}

/**
 * What to go and look for right now: species in season this month that the player has not logged,
 * natives first, common before rare (so the first targets are findable on an ordinary walk).
 */
export function lookForNow(month: number, logged: ReadonlySet<string>, limit = 3): Species[] {
  const inSeason = SPECIES.filter((s) => s.season.includes(month) && !logged.has(s.id));
  const rank = (s: Species) => (s.status === 'native' ? 0 : 10) + s.rarity;
  return inSeason.sort((a, b) => rank(a) - rank(b) || a.no - b.no).slice(0, limit);
}

const R = 6371000;
/** Metres between two [lng, lat] points. */
export function metres(a: [number, number], b: [number, number]): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]), dLng = toRad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Walking speed cap (m/s). Anything faster is a car, a bike or a GPS jump and earns nothing. */
export const MAX_WALK_SPEED = 3;
/** Metres that count from one GPS fix to the next, or 0 if it was not a plausible walk. */
export function walkStep(from: [number, number], to: [number, number], dtMs: number): number {
  const d = metres(from, to);
  if (d < 2 || dtMs <= 0) return 0;               // jitter
  if (d / (dtMs / 1000) > MAX_WALK_SPEED) return 0; // driving or teleporting
  return d;
}
export const WALK_REWARD_EVERY = 500;
export const WALK_REWARD = 5;
