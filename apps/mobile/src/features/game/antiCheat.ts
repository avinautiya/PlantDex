import type { Sighting } from './types';

/**
 * Client-side guards against logging from the couch. They raise the cost of cheating but cannot stop it:
 * real protection needs a server (photo + location + review). See docs/GAME_SYSTEMS.md.
 */
export const MIN_GAP_MS = 20_000;
export const HOURLY_CAP = 12;
export const DUPLICATE_WINDOW_MS = 6 * 3_600_000;
/** Share of points and influence granted before reviewers confirm an observation. */
export const PROVISIONAL = 0.5;

export type Check = { allowed: true; duplicate: boolean } | { allowed: false; reason: 'too_fast' | 'hourly_cap'; waitMs: number };

export function checkLog(recent: Pick<Sighting, 'speciesId' | 'cellId' | 'at'>[], speciesId: string, cellId: string, now: number): Check {
  const last = recent.reduce((m, s) => Math.max(m, s.at), 0);
  if (now - last < MIN_GAP_MS) return { allowed: false, reason: 'too_fast', waitMs: MIN_GAP_MS - (now - last) };
  const hour = recent.filter((s) => s.at > now - 3_600_000).sort((a, b) => a.at - b.at);
  if (hour.length >= HOURLY_CAP) return { allowed: false, reason: 'hourly_cap', waitMs: hour[0].at + 3_600_000 - now };
  return { allowed: true, duplicate: recent.some((s) => s.speciesId === speciesId && s.cellId === cellId && now - s.at < DUPLICATE_WINDOW_MS) };
}

/** Provisional share of an observation's value: full once confirmed, half until then. */
export const valueFactor = (status: Sighting['status']) => (status === undefined || status === 'confirmed' ? 1 : PROVISIONAL);
