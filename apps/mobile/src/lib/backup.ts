/**
 * Progress transfer without accounts: one JSON file holding the field save and the Adventure save.
 * Importing never trusts the file: the app's own sanitizers re-validate every part.
 */
export const BACKUP_APP = 'plantdex';
export const MAX_BACKUP_BYTES = 2_000_000;
export type Backup = { app: typeof BACKUP_APP; v: 1; at: number; field: unknown; rpg: unknown };

export const makeBackup = (field: unknown, rpg: unknown, at = Date.now()): string => JSON.stringify({ app: BACKUP_APP, v: 1, at, field, rpg } satisfies Backup);

export function parseBackup(text: string): { ok: true; backup: Backup } | { ok: false; message: string } {
  if (text.length > MAX_BACKUP_BYTES) return { ok: false, message: 'That file is too big to be a PlantDex backup.' };
  let j: unknown;
  try { j = JSON.parse(text); } catch { return { ok: false, message: 'That is not a PlantDex backup file.' }; }
  const o = j as Partial<Backup> | null;
  if (!o || typeof o !== 'object' || o.app !== BACKUP_APP || o.v !== 1 || typeof o.at !== 'number') return { ok: false, message: 'That is not a PlantDex backup file.' };
  if (!o.field || typeof o.field !== 'object') return { ok: false, message: 'The backup has no field progress.' };
  return { ok: true, backup: { app: BACKUP_APP, v: 1, at: o.at, field: o.field, rpg: o.rpg ?? null } };
}
