import type { Territory } from './territory';
import type { Bonus, Sighting } from './types';
import type { Vote } from './verify';
import type { ChestSave } from './rewards';

/** A plant outside the PlantDex catalogue: picked from iNaturalist's full plant list, or a mystery plant described in words. */
export type NicheLog = { id: string; taxonId: number | null; name: string; sci: string; rank: string; at: number; cellId: string; note: string; photoUri: string | null; refPhoto: string | null; points: number; status: 'pending' | 'needs_id' };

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
  notebook: NicheLog[];
  chest: ChestSave;
  levelClaims: number[];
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
    obj(x) && str(x.id) && !x.id.startsWith('seed-') && str(x.speciesId) && known.has(x.speciesId) && str(x.cellId) && num(x.at) && num(x.points) && x.points >= 0 && x.points <= 500);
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
  const notebook = (Array.isArray(raw.notebook) ? raw.notebook : []).filter((x): x is NicheLog => obj(x) && str(x.id) && str(x.name) && x.name.length <= 80 && num(x.at) && num(x.points) && x.points >= 0 && x.points <= 50 && str(x.cellId)).map((x) => ({ ...x, note: str(x.note) ? x.note.slice(0, 280) : '', sci: str(x.sci) ? x.sci : '', rank: str(x.rank) ? x.rank : 'species', taxonId: num(x.taxonId) ? x.taxonId : null, photoUri: str(x.photoUri) ? x.photoUri : null, refPhoto: str(x.refPhoto) && x.refPhoto.startsWith('https://') ? x.refPhoto : null, status: x.status === 'needs_id' ? 'needs_id' as const : 'pending' as const }));
  const c = obj(raw.chest) ? raw.chest : {};
  const chest: ChestSave = { last: str(c.last) ? c.last : null, day: num(c.day) && c.day >= 1 && c.day <= 7 ? c.day : 1 };
  const levelClaims = (Array.isArray(raw.levelClaims) ? raw.levelClaims : []).filter((n): n is number => num(n) && n >= 2 && n <= 200);
  return {
    v: 1, sightings, bonuses, claimed, territory, rivalScores, votes,
    privacy: raw.privacy !== false,
    rivalLogs: num(raw.rivalLogs) ? raw.rivalLogs : 0,
    walk: { day: str(w.day) ? w.day : '', meters: num(w.meters) ? w.meters : 0, paid: num(w.paid) ? w.paid : 0 },
    notebook, chest, levelClaims,
  };
}
