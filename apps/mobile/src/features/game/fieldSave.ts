import type { Territory } from './territory';
import type { Bonus, Sighting } from './types';
import type { Vote } from './verify';

/** What the field game keeps between sessions. Transient UI (toast, feed, selection) is not saved. */
export type FieldSave = {
  v: 1;
  sightings: Sighting[];
  bonuses: Bonus[];
  claimed: string[];
  territory: Territory;
  rivalScores: Record<string, number>;
  votes: Record<string, { vote: Vote; correct: boolean | null }>;
  privacy: boolean;
  rivalLogs: number;
  walk: { day: string; meters: number; paid: number };
};
export const FIELD_SAVE_KEY = 'plantdex.field.v1';

const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const str = (x: unknown): x is string => typeof x === 'string';
const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/**
 * Accepts only well-formed records from storage; anything odd is dropped rather than trusted.
 * `known` limits sightings to species that still exist in the catalogue.
 */
export function sanitizeField(raw: unknown, known: ReadonlySet<string>): FieldSave | null {
  if (!obj(raw) || raw.v !== 1) return null;
  const sightings = (Array.isArray(raw.sightings) ? raw.sightings : []).filter((x): x is Sighting =>
    obj(x) && str(x.id) && str(x.speciesId) && known.has(x.speciesId) && str(x.cellId) && num(x.at) && num(x.points) && x.points >= 0 && x.points <= 500);
  const bonuses = (Array.isArray(raw.bonuses) ? raw.bonuses : []).filter((x): x is Bonus => obj(x) && num(x.at) && num(x.points) && x.points >= 0 && x.points <= 1000 && str(x.label));
  const claimed = (Array.isArray(raw.claimed) ? raw.claimed : []).filter(str);
  const territory: Territory = {};
  if (obj(raw.territory)) for (const [cell, inf] of Object.entries(raw.territory)) {
    if (!obj(inf)) continue;
    const clean: Record<string, number> = {};
    for (const [who, pts] of Object.entries(inf)) if (num(pts) && pts >= 0) clean[who] = pts;
    territory[cell] = clean;
  }
  const rivalScores: Record<string, number> = {};
  if (obj(raw.rivalScores)) for (const [k, v] of Object.entries(raw.rivalScores)) if (num(v)) rivalScores[k] = v;
  const votes: FieldSave['votes'] = {};
  if (obj(raw.votes)) for (const [k, v] of Object.entries(raw.votes)) if (obj(v) && str(v.vote) && (v.correct === null || typeof v.correct === 'boolean')) votes[k] = { vote: v.vote as Vote, correct: v.correct as boolean | null };
  const w = obj(raw.walk) ? raw.walk : {};
  return {
    v: 1, sightings, bonuses, claimed, territory, rivalScores, votes,
    privacy: raw.privacy !== false,
    rivalLogs: num(raw.rivalLogs) ? raw.rivalLogs : 0,
    walk: { day: str(w.day) ? w.day : '', meters: num(w.meters) ? w.meters : 0, paid: num(w.paid) ? w.paid : 0 },
  };
}
