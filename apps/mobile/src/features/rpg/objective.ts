import { MAPS, THORN_ROW } from './maps';
import { SCENES } from './story';
import { blightNeeded } from './encounter';
import type { RpgState } from './types';

export type Target = { map: string; x: number; y: number; label: string };

const entityPos = (map: string, id: string) => { const e = MAPS[map].entities.find((x) => x.id === id); return e ? { x: e.x, y: e.y } : null; };

/** Where the main objective currently points, or null when there is nothing to chase. */
export function mainTarget(s: RpgState): Target | null {
  if (!s.started || !s.flags.prologue_done || s.flags.heart_down) return null;
  const at = (map: string, id: string, label: string): Target | null => { const p = entityPos(map, id); return p ? { map, ...p, label } : null; };
  if (!s.flags.seed1 && !(s.flags['tr:prairie-grunt-0'] && s.flags['tr:prairie-grunt-1'])) return at('prairie', s.flags['tr:prairie-grunt-0'] ? 'prairie-grunt-1' : 'prairie-grunt-0', 'Everbloom checkpoint');
  if (!s.flags.seed1 && !s.flags.pump_off) return s.flags['tr:barn-foreman'] ? { map: 'barn', x: 6, y: 1, label: 'Shut the feed valve' } : at('barn', 'barn-foreman', 'Beat Foreman Thorn');
  if (!s.flags.seed1) return at('prairie', 'prairie-boss', (s.blight.prairie ?? 0) < blightNeeded('prairie') ? 'Johnsongrass King (after 3 Blight)' : 'Johnsongrass King');
  if (!s.flags.seed2) return at('hollow', 'timbers-boss', (s.blight.timbers ?? 0) < blightNeeded('timbers') ? 'Privet Thicket (after 4 Blight)' : 'Privet Thicket');
  if (!s.flags.seed3) return at('creek', 'creek-boss', (s.blight.creek ?? 0) < blightNeeded('creek') ? 'Tallow Tyrant (after 4 Blight)' : 'Tallow Tyrant');
  if (!s.flags.seed4) return s.items.nurserykey ? at('nursery', 'mayor', 'Mayor Bright') : at('town', 'town-guide', 'Clerk Dot');
  if (!s.flags.vault_open) return at('hall', 'elder', 'Elder Moss');
  return at('vault', 'heart', 'The Blight Heart');
}

/** The exit tile on `from` that leads toward `to` (breadth-first over the map graph). */
export function nextHop(from: string, to: string): { x: number; y: number } | null {
  if (from === to) return null;
  const prev = new Map<string, { map: string; x: number; y: number }>();
  const q = [from]; const seen = new Set([from]);
  while (q.length) {
    const cur = q.shift() as string;
    for (const e of MAPS[cur].exits) {
      if (seen.has(e.to)) continue;
      seen.add(e.to); prev.set(e.to, { map: cur, x: e.x, y: e.y }); q.push(e.to);
      if (e.to === to) {
        let node = e.to; let step = prev.get(node) as { map: string; x: number; y: number };
        while (step.map !== from) { node = step.map; step = prev.get(node) as { map: string; x: number; y: number }; }
        return { x: step.x, y: step.y };
      }
    }
  }
  return null;
}

const GLYPHS = ['▶', '◢', '▼', '◣', '◀', '◤', '▲', '◥'];
/** An arrow glyph and tile distance from one tile toward another. */
export function bearing(fx: number, fy: number, tx: number, ty: number): { glyph: string; dist: number } {
  const dx = tx - fx, dy = ty - fy;
  const angle = Math.atan2(dy, dx);
  const idx = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
  return { glyph: GLYPHS[idx], dist: Math.abs(dx) + Math.abs(dy) };
}

/** Where to point the player right now: the target itself, or the exit that leads toward it. */
export function guide(s: RpgState, here: { map: string; x: number; y: number }): { x: number; y: number; label: string; local: boolean; glyph: string; dist: number } | null {
  const t = mainTarget(s);
  if (!t) return null;
  if (t.map === here.map) return { x: t.x, y: t.y, label: t.label, local: true, ...bearing(here.x, here.y, t.x, t.y) };
  const hop = nextHop(here.map, t.map);
  if (!hop) return null;
  return { x: hop.x, y: hop.y, label: `${t.label}, in ${MAPS[t.map].name}`, local: false, ...bearing(here.x, here.y, hop.x, hop.y) };
}

export type Step = { text: string; done: boolean; target: Target | null };
const pickupPos = (map: string, id: string): Target | null => { const p = MAPS[map].pickups.find((x) => x.id === id); return p ? { map, x: p.x, y: p.y, label: '' } : null; };
const interactPos = (map: string, scene: string): Target | null => { const i = MAPS[map].interact.find((x) => x.scenes.length && x.scenes === (SCENES[scene] ?? null)); return i ? { map, x: i.x, y: i.y, label: '' } : null; };

/** The current chapter as a checklist, so the player always knows every step and where it is. */
export function checklist(s: RpgState): { title: string; steps: Step[] } | null {
  if (!s.started || !s.flags.prologue_done || s.flags.heart_down) return null;
  const t = (map: string, id: string): Target | null => { const p = entityPos(map, id); return p ? { map, ...p, label: '' } : null; };
  const blight = (r: 'prairie' | 'timbers' | 'creek' | 'town') => `Clear Blight (red rings) ${Math.min(s.blight[r] ?? 0, blightNeeded(r))}/${blightNeeded(r)}`;
  if (!s.flags.seed1) {
    const steps: Step[] = [
      { text: 'Get past the Everbloom crew at the fence', done: !!(s.flags['tr:prairie-grunt-0'] && s.flags['tr:prairie-grunt-1']), target: t('prairie', 'prairie-grunt-0') },
      { text: 'Beat Foreman Thorn in the barn', done: !!s.flags['tr:barn-foreman'], target: t('barn', 'barn-foreman') },
      { text: 'Shut the feed valve', done: !!s.flags.pump_off, target: { map: 'barn', x: 6, y: 1, label: '' } },
      { text: blight('prairie'), done: (s.blight.prairie ?? 0) >= blightNeeded('prairie'), target: null },
      { text: 'Cut through the thorn wall (LEAF)', done: s.opened.some((k) => k.startsWith('prairie:') && k.endsWith(`,${THORN_ROW}`)), target: null },
      { text: 'Beat the Johnsongrass King', done: !!s.flags.seed1, target: t('prairie', 'prairie-boss') },
    ];
    if (s.quests.pouch === 'active' && !s.items.pouch) steps.push({ text: "Side: find Sol's pouch (chest)", done: false, target: interactPos('prairie', 'chest_pouch') });
    if (!s.flags.note1) steps.push({ text: 'Side: find the torn journal page', done: false, target: pickupPos('prairie', 'note1') });
    return { title: 'CHAPTER 1 · BLUE HORIZON', steps };
  }
  if (!s.flags.seed2) return { title: 'CHAPTER 2 · CROSS TIMBERS', steps: [{ text: blight('timbers'), done: (s.blight.timbers ?? 0) >= blightNeeded('timbers'), target: null }, { text: 'Find Hollow Oak and the Privet Thicket', done: false, target: t('hollow', 'timbers-boss') }] };
  if (!s.flags.seed3) return { title: 'CHAPTER 3 · CREEK BOTTOM', steps: [{ text: blight('creek'), done: (s.blight.creek ?? 0) >= blightNeeded('creek'), target: null }, { text: 'Beat the Tallow Tyrant', done: false, target: t('creek', 'creek-boss') }] };
  if (!s.flags.seed4) return { title: 'CHAPTER 4 · BRICKFIELD', steps: [{ text: 'Get the nursery key from Clerk Dot', done: !!s.items.nurserykey, target: t('town', 'town-guide') }, { text: 'Confront Mayor Bright', done: false, target: t('nursery', 'mayor') }] };
  return { title: 'FINALE · THE SEED VAULT', steps: [{ text: 'Bring the four seeds to Elder Moss', done: !!s.flags.vault_open, target: t('hall', 'elder') }, { text: 'Stop the Blight Heart', done: false, target: t('vault', 'heart') }] };
}
