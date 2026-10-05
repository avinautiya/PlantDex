import { cellToLatLng, cellToParent } from 'h3-js';
import type { Species } from '../dex/species';
import type { Sighting } from './types';

/** Obscured exports snap to an H3 res-8 cell (~0.9 km across) so nobody can infer a home or a favourite spot. */
export const OBSCURED_RES = 8;
export const OBSCURED_PRECISION_M = 900;
export const EXACT_PRECISION_M = 150;

const esc = (v: string | number | boolean | null | undefined) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const CSV_HEADER = ['observation_id', 'observed_on', 'common_name', 'scientific_name', 'family', 'origin', 'identification_confidence', 'community_review', 'life_stage', 'abundance', 'cultivated', 'latitude', 'longitude', 'location_precision_m', 'notes', 'has_photo'];

/**
 * Observation export in a Darwin-Core-flavoured CSV, ready for a spreadsheet or later submission to a biodiversity database.
 * PlantDex only ever stores an H3 cell, never raw GPS.
 */
export function toCsv(rows: Sighting[], species: (id: string) => Species | undefined, obscure: boolean): string {
  const lines = [CSV_HEADER.join(',')];
  for (const r of rows) {
    const sp = species(r.speciesId);
    const cell = obscure ? cellToParent(r.cellId, OBSCURED_RES) : r.cellId;
    const [lat, lng] = cellToLatLng(cell);
    lines.push([
      r.id, new Date(r.at).toISOString(), sp?.common, sp?.sci, sp?.family, sp?.status, r.confidence ?? 'sure', r.status ?? 'confirmed', r.stage ?? '', r.abundance ?? '', r.cultivated ? 'planted' : 'wild',
      lat.toFixed(5), lng.toFixed(5), obscure ? OBSCURED_PRECISION_M : EXACT_PRECISION_M, r.note ?? '', r.photoUri ? 'yes' : 'no',
    ].map(esc).join(','));
  }
  return lines.join('\n') + '\n';
}
