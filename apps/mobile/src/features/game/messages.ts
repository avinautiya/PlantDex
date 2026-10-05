import { rivalName } from './rivals';
import type { Outcome } from './territory';

export const cellTag = (id: string) => id.slice(-5).toUpperCase();

/** Player-facing text for what a sighting did to a cell. */
export function describeOutcome(o: Outcome, cellId: string, points: number): { text: string; tone: 'good' | 'warn' | 'info' } {
  const tag = cellTag(cellId);
  switch (o.kind) {
    case 'claimed': return { text: o.from ? `+${points} · You took cell ${tag} from ${rivalName(o.from)}!` : `+${points} · You claimed cell ${tag}!`, tone: 'good' };
    case 'reinforced': return { text: `+${points} · Cell ${tag} reinforced`, tone: 'good' };
    case 'contested': return { text: `+${points} · Cell ${tag} is contested (gap ${o.gap})`, tone: 'warn' };
    case 'trailing': return { text: `+${points} · ${rivalName(o.rival)} still leads cell ${tag} by ${o.gap}`, tone: 'warn' };
    case 'building': return { text: `+${points} · ${o.needed} more to claim cell ${tag}`, tone: 'info' };
  }
}
