import { SPECIES } from '../dex/species';
import type { RpgState } from './types';

/**
 * Friend duels without a server: your team is packed into a short code ("PD1.bluebonnet:12,redbud:10").
 * A friend pastes it and battles a copy of your team. Real-time proximity duels need a backend.
 */
export type DuelFoe = { speciesId: string; level: number };
const PREFIX = 'PD1.';
export const DUEL_MAX_LEVEL = 40;

export function encodeDuel(s: RpgState): string {
  const team = s.party.map((u) => s.roster.find((c) => c.uid === u)).filter((c): c is NonNullable<typeof c> => !!c);
  return PREFIX + team.map((c) => `${c.speciesId}:${c.level}`).join(',');
}

/** Returns the foes, or null if the code is malformed. Levels are clamped so a code cannot be abused. */
export function decodeDuel(code: string): DuelFoe[] | null {
  const t = code.trim();
  if (!t.startsWith(PREFIX)) return null;
  const parts = t.slice(PREFIX.length).split(',');
  if (parts.length < 1 || parts.length > 3) return null;
  const out: DuelFoe[] = [];
  for (const p of parts) {
    const m = /^([a-z]+):(\d{1,2})$/.exec(p);
    if (!m || !SPECIES.some((x) => x.id === m[1])) return null;
    out.push({ speciesId: m[1], level: Math.max(1, Math.min(DUEL_MAX_LEVEL, Number(m[2]))) });
  }
  return out;
}
