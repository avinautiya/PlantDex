import { MAPS } from './maps';
import { BLIGHT_NEEDED } from './encounter';
import type { RpgState } from './types';

export type Target = { map: string; x: number; y: number; label: string };

const entityPos = (map: string, id: string) => { const e = MAPS[map].entities.find((x) => x.id === id); return e ? { x: e.x, y: e.y } : null; };

/** Where the main objective currently points, or null when there is nothing to chase. */
export function mainTarget(s: RpgState): Target | null {
  if (!s.started || !s.flags.prologue_done || s.flags.heart_down) return null;
  const at = (map: string, id: string, label: string): Target | null => { const p = entityPos(map, id); return p ? { map, ...p, label } : null; };
  if (!s.flags.seed1 && !(s.flags['tr:prairie-grunt-0'] && s.flags['tr:prairie-grunt-1'])) return at('prairie', 'prairie-grunt-0', 'Everbloom checkpoint');
  if (!s.flags.seed1 && !s.flags.pump_off) return s.flags['tr:barn-foreman'] ? { map: 'barn', x: 6, y: 1, label: 'Shut the feed valve' } : at('barn', 'barn-foreman', 'Beat Foreman Thorn');
  if (!s.flags.seed1) return at('prairie', 'prairie-boss', (s.blight.prairie ?? 0) < BLIGHT_NEEDED ? 'Johnsongrass King (clear 4 Blight first)' : 'Johnsongrass King');
  if (!s.flags.seed2) return at('hollow', 'timbers-boss', (s.blight.timbers ?? 0) < BLIGHT_NEEDED ? 'Privet Thicket (clear 4 Blight first)' : 'Privet Thicket');
  if (!s.flags.seed3) return at('creek', 'creek-boss', (s.blight.creek ?? 0) < BLIGHT_NEEDED ? 'Tallow Tyrant (clear 4 Blight first)' : 'Tallow Tyrant');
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
  return { x: hop.x, y: hop.y, label: `${t.label} · via ${MAPS[t.map].name}`, local: false, ...bearing(here.x, here.y, hop.x, hop.y) };
}
