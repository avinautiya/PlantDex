import { FORM_LABEL } from '../dex/fieldGuide';
import type { Species } from '../dex/species';
import type { QuestDef } from './types';

/**
 * Automatic quest rotation: no server and no code change needed.
 * Quests are generated from the calendar (a seeded shuffle) and from the species data (what is in season now).
 * Same date => same quests on every device, so the whole community shares the same daily/weekly board.
 */
const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export const startOfWeek = (d: Date) => { const s = new Date(d.getFullYear(), d.getMonth(), d.getDate()); s.setDate(s.getDate() - ((s.getDay() + 6) % 7)); return s.getTime(); };
export const weekKey = (d: Date) => dayKey(new Date(startOfWeek(d)));
const DAY = 86_400_000;

function seedOf(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed: number) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = <T,>(r: () => number, list: T[]) => list[Math.floor(r() * list.length)];

export function generateDaily(now: Date, species: Species[]): QuestDef[] {
  const key = dayKey(now), r = rng(seedOf(`daily:${key}`));
  const startsAt = startOfDay(now), endsAt = startsAt + DAY;
  const month = now.getMonth() + 1;
  const inSeason = species.filter((s) => s.season.includes(month) && s.season.length < 12 && s.rarity <= 2);
  const hunt = pick(r, inSeason.length ? inSeason : species);
  const walk = 2 + Math.floor(r() * 2);
  const stewardship = r() < 0.5;
  const ring = 2 + Math.floor(r() * 2), slot = Math.floor(r() * 6);
  const base = { scope: 'daily' as const, startsAt, endsAt };
  return [
    { ...base, id: `d-${key}-0`, title: 'Field walk', desc: `Log ${walk} plants today.`, reward: 30, rule: { type: 'log_any', count: walk } },
    { ...base, id: `d-${key}-1`, title: `Hunt: ${FORM_LABEL[hunt.form].toLowerCase()} in season`, desc: 'Find this plant. It is at its best right now.', hint: hunt.look, reward: 40 + 10 * hunt.rarity, rule: { type: 'log_species', speciesIds: [hunt.id], count: 1 } },
    stewardship
      ? { ...base, id: `d-${key}-2`, title: 'Report an invader', desc: 'Log one invasive plant. Documenting them helps land managers.', reward: 45, rule: { type: 'log_status', status: 'invasive', count: 1 } }
      : { ...base, id: `d-${key}-2`, title: 'Know your natives', desc: 'Log two native plants.', reward: 40, rule: { type: 'log_status', status: 'native', count: 2 } },
    { ...base, id: `d-${key}-3`, title: 'Reach the marker', desc: 'Log a plant in the marked cell.', reward: 60, rule: { type: 'log_in_target', target: { ring, slot }, count: 1 } },
    { ...base, id: `d-${key}-4`, title: 'Indoor explorer', desc: 'Win or befriend 2 in Adventure.', reward: 30, rule: { type: 'adventure_nodes', count: 2 } },
  ];
}

export function generateWeekly(now: Date): QuestDef[] {
  const key = weekKey(now), r = rng(seedOf(`weekly:${key}`));
  const startsAt = startOfWeek(now), endsAt = startsAt + 7 * DAY;
  const base = { scope: 'weekly' as const, startsAt, endsAt };
  const pool: Omit<QuestDef, 'id' | 'scope' | 'startsAt' | 'endsAt'>[] = [
    { title: 'Ten sightings', desc: 'Log 10 plants this week.', reward: 150, rule: { type: 'log_any', count: 10 } },
    { title: 'Four families', desc: 'Log plants from 4 different plant families.', reward: 150, rule: { type: 'log_distinct_families', count: 4 } },
    { title: 'Hold the line', desc: 'Hold 3 cells at the end of the week.', reward: 200, rule: { type: 'claim_cells', count: 3 } },
    { title: 'Rare find', desc: 'Log a rare plant.', reward: 120, rule: { type: 'log_rarity', min: 3, count: 1 } },
    { title: 'Fresh ground', desc: 'Log a plant in 3 cells you have not explored.', reward: 130, rule: { type: 'log_new_cells', count: 3 } },
    { title: 'New to you', desc: 'Add 3 new species to your dex.', reward: 140, rule: { type: 'log_new_species', count: 3 } },
    { title: 'Trailblazer', desc: 'Win or befriend 8 in Adventure.', reward: 120, rule: { type: 'adventure_nodes', count: 8 } },
  ];
  const order = pool.map((p, i) => ({ p, k: r(), i })).sort((a, b) => a.k - b.k).slice(0, 3);
  return order.map(({ p }, i) => ({ ...base, ...p, id: `w-${key}-${i}` }));
}

/** Everything that is active right now, regardless of the remote feed. */
export const generateAll = (now: Date, species: Species[]) => [...generateDaily(now, species), ...generateWeekly(now)];
