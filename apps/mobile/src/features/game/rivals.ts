import { ME, addInfluence, type Territory } from './territory';

/**
 * SIMULATED rivals. They stand in for other players until there is a backend: they hold cells around the
 * player and keep logging while the app is open so the territory battle is visible in the prototype.
 */
export type Rival = { id: string; name: string; weekly: number };
export const RIVALS: Rival[] = [
  { id: 'kestrel', name: 'Kestrel', weekly: 560 },
  { id: 'fernwick', name: 'Fernwick', weekly: 470 },
  { id: 'mossmapper', name: 'MossMapper', weekly: 390 },
  { id: 'sage9', name: 'Sage_9', weekly: 300 },
  { id: 'oakandash', name: 'OakAndAsh', weekly: 210 },
  { id: 'wren', name: 'Wren', weekly: 120 },
];
export const rivalName = (id: string) => (id === ME ? 'You' : RIVALS.find((r) => r.id === id)?.name ?? id);

export type CellRef = { id: string; d: number };

function hash(s: string, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
const pickRival = (id: string, salt: number) => RIVALS[Math.floor(hash(id, salt) * RIVALS.length)].id;

/**
 * Deterministic starting map for a player standing in `cells[0]`'s neighbourhood.
 * Ring 0: a little presence so one more sighting claims the cell. Ring 1 carries one cell of each kind.
 */
export function seedTerritory(cells: CellRef[]): Territory {
  let t: Territory = {};
  const ring1 = cells.filter((c) => c.d === 1).sort((a, b) => a.id.localeCompare(b.id));
  const set = (id: string, mine: number, rival?: [string, number]) => {
    if (mine) t = addInfluence(t, id, ME, mine);
    if (rival) t = addInfluence(t, id, rival[0], rival[1]);
  };
  cells.filter((c) => c.d === 0).forEach((c) => set(c.id, 20));
  // held, contested, rival-held, explored, then untouched
  const plan: [number, [string, number]?][] = [[45], [40, ['kestrel', 48]], [0, ['fernwick', 55]], [15], [0], [0]];
  ring1.forEach((c, i) => { const [mine, rival] = plan[i] ?? [0]; set(c.id, mine, rival); });
  // Beyond the first ring: sparse presence only near the player, so the board stays readable.
  cells.filter((c) => c.d >= 2 && c.d <= 8).forEach((c) => {
    const r = hash(c.id, 5);
    if (r < 0.10) set(c.id, 10 + Math.floor(hash(c.id, 6) * 15));
    else if (r < 0.20) set(c.id, 0, [pickRival(c.id, 7), 30 + Math.floor(hash(c.id, 8) * 40)]);
    else if (r < 0.215 && c.d <= 4) set(c.id, 35, [pickRival(c.id, 9), 40]);
  });
  return t;
}

/** One simulated rival move: some rival adds influence to a cell near the player. */
export function rivalMove(cells: CellRef[], rnd: () => number): { rival: string; cellId: string; pts: number } {
  const near = cells.filter((c) => c.d <= 4);
  const cell = near[Math.floor(rnd() * near.length)];
  return { rival: RIVALS[Math.floor(rnd() * RIVALS.length)].id, cellId: cell.id, pts: 10 + Math.floor(rnd() * 11) };
}
