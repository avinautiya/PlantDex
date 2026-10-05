import type { Species } from '../dex/species';
import type { Sighting } from '../game/types';
import type { QuestDef, QuestProgress, Rule, Target } from './types';

export type EvalContext = {
  sightings: Sighting[];
  species: (id: string) => Species | undefined;
  /** Month (1-12) used for in-season checks. */
  month: number;
  /** Resolve a relative map target to a real H3 cell id near the player. */
  resolveCell: (t: Target) => string | null;
  cellsHeld: number;
  /** Adventure stops cleared (stars > 0), with timestamps. */
  adventureLog?: { at: number; stars: number }[];
};

const goalOf = (r: Rule) => r.count;

/** Pure: progress of one quest, derived from the sighting log. No counters to keep in sync. */
export function evaluate(q: QuestDef, ctx: EvalContext): QuestProgress {
  const inWindow = ctx.sightings.filter((s) => s.at >= q.startsAt && s.at < q.endsAt);
  const sp = (s: Sighting) => ctx.species(s.speciesId);
  const r = q.rule;
  let value = 0;
  switch (r.type) {
    case 'log_any': value = inWindow.length; break;
    case 'log_status': value = inWindow.filter((s) => sp(s)?.status === r.status).length; break;
    case 'log_rarity': value = inWindow.filter((s) => (sp(s)?.rarity ?? 0) >= r.min).length; break;
    case 'log_species': value = inWindow.filter((s) => r.speciesIds.includes(s.speciesId)).length; break;
    case 'log_family': value = inWindow.filter((s) => sp(s)?.family === r.family).length; break;
    case 'log_form': value = inWindow.filter((s) => sp(s)?.form === r.form).length; break;
    case 'log_in_season': value = inWindow.filter((s) => sp(s)?.season.includes(ctx.month)).length; break;
    case 'log_new_species': value = inWindow.filter((s) => s.first).length; break;
    case 'log_new_cells': value = inWindow.filter((s) => s.newCell).length; break;
    case 'log_distinct_species': value = new Set(inWindow.map((s) => s.speciesId)).size; break;
    case 'log_distinct_families': value = new Set(inWindow.map((s) => sp(s)?.family).filter(Boolean)).size; break;
    case 'log_in_target': { const cell = ctx.resolveCell(r.target); value = cell ? inWindow.filter((s) => s.cellId === cell).length : 0; break; }
    case 'claim_cells': value = ctx.cellsHeld; break;
    case 'adventure_nodes': value = (ctx.adventureLog ?? []).filter((x) => x.stars > 0 && x.at >= q.startsAt && x.at < q.endsAt).length; break;
  }
  const goal = goalOf(r);
  return { value: Math.min(value, goal), goal, done: value >= goal };
}

// ---- remote feed validation -------------------------------------------------

const STATUSES = ['native', 'introduced', 'invasive'];
const FORMS = ['wildflower', 'tree', 'shrub', 'grass', 'cactus', 'vine'];
const isInt = (n: unknown, min = 1, max = 500): n is number => typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;
const isStr = (s: unknown, max = 200): s is string => typeof s === 'string' && s.length > 0 && s.length <= max;

/** Returns a clean Rule or null. Never trusts remote data: unknown shapes are dropped, not crashed on. */
export function parseRule(raw: any, knownSpecies: Set<string>): Rule | null {
  if (!raw || typeof raw !== 'object' || !isInt(raw.count)) return null;
  const count = raw.count;
  switch (raw.type) {
    case 'log_any': case 'log_in_season': case 'log_new_species': case 'log_new_cells': case 'log_distinct_species': case 'log_distinct_families': case 'claim_cells': case 'adventure_nodes':
      return { type: raw.type, count };
    case 'log_status': return STATUSES.includes(raw.status) ? { type: 'log_status', status: raw.status, count } : null;
    case 'log_rarity': return raw.min === 1 || raw.min === 2 || raw.min === 3 ? { type: 'log_rarity', min: raw.min, count } : null;
    case 'log_species': return Array.isArray(raw.speciesIds) && raw.speciesIds.length > 0 && raw.speciesIds.length <= 24 && raw.speciesIds.every((i: unknown) => typeof i === 'string' && knownSpecies.has(i)) ? { type: 'log_species', speciesIds: raw.speciesIds, count } : null;
    case 'log_family': return isStr(raw.family, 40) ? { type: 'log_family', family: raw.family, count } : null;
    case 'log_form': return FORMS.includes(raw.form) ? { type: 'log_form', form: raw.form, count } : null;
    case 'log_in_target': return raw.target && isInt(raw.target.ring, 1, 6) && isInt(raw.target.slot, 0, 50) ? { type: 'log_in_target', target: { ring: raw.target.ring, slot: raw.target.slot }, count } : null;
    default: return null;
  }
}

/**
 * Parse the remote events feed:  { "version": 1, "events": [ { id, title, desc, reward, startsAt, endsAt, rule } ] }
 * Invalid entries are skipped. Only events active at `now` are returned.
 */
export function parseFeed(json: unknown, knownSpecies: Set<string>, now: number): { events: QuestDef[]; skipped: number } {
  const list = (json as any)?.events;
  if (!json || (json as any).version !== 1 || !Array.isArray(list)) return { events: [], skipped: 0 };
  const events: QuestDef[] = [];
  let skipped = 0;
  for (const e of list.slice(0, 20)) {
    const startsAt = Date.parse(e?.startsAt), endsAt = Date.parse(e?.endsAt);
    const rule = parseRule(e?.rule, knownSpecies);
    const ok = e && isStr(e.id, 60) && isStr(e.title, 60) && isStr(e.desc, 200) && isInt(e.reward, 0, 1000) && rule && Number.isFinite(startsAt) && Number.isFinite(endsAt) && endsAt > startsAt;
    if (!ok) { skipped++; continue; }
    if (now < startsAt || now >= endsAt) continue;
    events.push({ id: `e-${e.id}`, scope: 'event', title: e.title, desc: e.desc, hint: isStr(e.hint, 200) ? e.hint : undefined, reward: e.reward, rule, startsAt, endsAt });
  }
  return { events, skipped };
}
