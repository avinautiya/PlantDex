import type { Species } from '../dex/species';
import type { Sighting } from './types';

export type Badge = { id: string; title: string; desc: string; value: number; goal: number; earned: boolean };

const day = (t: number) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
const DAY = 86_400_000;

/** Consecutive local days with at least one sighting, ending today (or yesterday, so the streak survives until midnight). */
export function streakDays(sightings: Pick<Sighting, 'at'>[], now: number): number {
  const days = new Set(sightings.map((s) => day(s.at)));
  let cursor = day(now);
  if (!days.has(cursor)) cursor -= DAY;
  let n = 0;
  while (days.has(cursor)) { n++; cursor -= DAY; }
  return n;
}

export function computeBadges(sightings: Sighting[], species: (id: string) => Species | undefined, extra: { verified: number; streak: number; held: number }): Badge[] {
  const distinct = new Set(sightings.map((s) => s.speciesId)).size;
  const count = (pred: (sp: Species) => boolean) => sightings.filter((s) => { const sp = species(s.speciesId); return !!sp && pred(sp); }).length;
  const defs: [string, string, string, number, number][] = [
    ['sprout', 'First Sprout', 'Log your first plant.', sightings.length, 1],
    ['ten', 'Ten Species', 'Document 10 different species.', distinct, 10],
    ['native', 'Native Defender', 'Log 5 native plants.', count((sp) => sp.status === 'native'), 5],
    ['invader', 'Invader Hunter', 'Report 3 invasive plants.', count((sp) => sp.status === 'invasive'), 3],
    ['mapper', 'Cartographer', 'Log plants in 8 different cells.', new Set(sightings.map((s) => s.cellId)).size, 8],
    ['photo', 'Photographer', 'Attach photos to 5 sightings.', sightings.filter((s) => !!s.photoUri).length, 5],
    ['verifier', 'Sharp Eyes', 'Review 10 community IDs.', extra.verified, 10],
    ['streak', 'Three-Day Streak', 'Log plants 3 days in a row.', extra.streak, 3],
    ['holder', 'Landholder', 'Hold 3 cells at once.', extra.held, 3],
  ];
  return defs.map(([id, title, desc, value, goal]) => ({ id, title, desc, value: Math.min(value, goal), goal, earned: value >= goal }));
}
