/**
 * Reasons to come back: a daily chest earned by doing something real, on a 7-day track that resets if you miss a day,
 * and a reward for every field level. Rewards feed both modes: XP for the field, dew/seeds/nectar for Adventure.
 */
export type Loot = { xp: number; dew: number; seeds: number; nectar: number };
const L = (xp: number, dew = 0, seeds = 0, nectar = 0): Loot => ({ xp, dew, seeds, nectar });
export const CHEST_TRACK: Loot[] = [L(10, 30), L(15, 0, 1), L(15, 50), L(20, 0, 0, 1), L(25, 80, 1), L(25, 0, 0, 1), L(60, 150, 2, 2)];

export type ChestSave = { last: string | null; day: number };
const dayBefore = (d: string) => { const t = new Date(`${d}T12:00:00Z`); t.setUTCDate(t.getUTCDate() - 1); return t.toISOString().slice(0, 10); };

/** Where the player is on the track today. `active` = they logged, walked or finished a quest today. */
export function chestState(today: string, save: ChestSave, active: boolean): { claimed: boolean; ready: boolean; day: number; loot: Loot } {
  if (save.last === today) return { claimed: true, ready: false, day: save.day, loot: CHEST_TRACK[save.day - 1] };
  const day = save.last && save.last === dayBefore(today) ? (save.day % 7) + 1 : 1;
  return { claimed: false, ready: active, day, loot: CHEST_TRACK[day - 1] };
}

/** Reaching a field level pays out; every fifth level is a big one. */
export function levelLoot(level: number): Loot {
  const big = level % 5 === 0;
  return L(0, 40 * level * (big ? 2 : 1), 1 + Math.floor(level / 4), big ? 2 : level % 3 === 0 ? 1 : 0);
}
export const lootText = (l: Loot) => [l.xp && `+${l.xp} XP`, l.dew && `${l.dew} DEW`, l.seeds && `${l.seeds} SEED${l.seeds > 1 ? 'S' : ''}`, l.nectar && `${l.nectar} NECTAR`].filter(Boolean).join(' · ');
