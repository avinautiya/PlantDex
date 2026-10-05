/**
 * Territory model. Every sighting adds influence to the H3 cell where it was logged.
 * A cell is HELD by the player with the most influence, once they have at least CLAIM points.
 * It is CONTESTED when the player is one of the top two and the gap is at most MARGIN.
 * Fog is personal: a cell stays unresolved until the player has some influence in it.
 */
export const ME = 'me';
export const CLAIM = 30;
export const MARGIN = 15;

export type Influence = Record<string, number>;
export type Territory = Record<string, Influence>;
export type CellState = 'unexplored' | 'explored' | 'self' | 'other' | 'contested';
export type CellView = {
  state: CellState;
  fog: 0 | 1;
  holder: string | null;
  mine: number;
  /** Strongest rival in the cell, if any. */
  rival: { id: string; pts: number } | null;
};

export function cellView(inf: Influence | undefined): CellView {
  const entries = Object.entries(inf ?? {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const mine = inf?.[ME] ?? 0;
  const top = entries[0];
  const holder = top && top[1] >= CLAIM ? top[0] : null;
  const rivalEntry = entries.find(([id]) => id !== ME);
  const rival = rivalEntry ? { id: rivalEntry[0], pts: rivalEntry[1] } : null;
  const second = entries[1];
  const contested = !!holder && !!second && second[1] >= CLAIM && top[1] - second[1] <= MARGIN && (top[0] === ME || second[0] === ME);
  const state: CellState = contested ? 'contested' : holder === ME ? 'self' : holder ? 'other' : mine > 0 ? 'explored' : 'unexplored';
  return { state, fog: mine > 0 ? 0 : 1, holder, mine, rival };
}

export function addInfluence(t: Territory, cellId: string, player: string, pts: number): Territory {
  const cur = t[cellId] ?? {};
  return { ...t, [cellId]: { ...cur, [player]: (cur[player] ?? 0) + pts } };
}

/** Number of cells each player currently holds (contested cells count for the leader). */
export function holdings(t: Territory): Record<string, number> {
  const out: Record<string, number> = {};
  for (const inf of Object.values(t)) {
    const holder = cellView(inf).holder;
    if (holder) out[holder] = (out[holder] ?? 0) + 1;
  }
  return out;
}

export type Outcome =
  | { kind: 'claimed'; from: string | null }
  | { kind: 'reinforced' }
  | { kind: 'contested'; gap: number }
  | { kind: 'trailing'; gap: number; rival: string }
  | { kind: 'building'; needed: number };

/** What happened to the player's standing in a cell after their influence grew. */
export function outcomeOf(before: CellView, after: CellView): Outcome {
  if (after.holder === ME && before.holder !== ME) return { kind: 'claimed', from: before.holder };
  if (after.state === 'contested') return { kind: 'contested', gap: Math.abs((after.rival?.pts ?? 0) - after.mine) };
  if (after.holder === ME) return { kind: 'reinforced' };
  if (after.holder && after.rival) return { kind: 'trailing', gap: after.rival.pts - after.mine, rival: after.rival.id };
  return { kind: 'building', needed: Math.max(0, CLAIM - after.mine) };
}

export type Row = { id: string; name: string; score: number; cells: number; isMe: boolean };

/** Rolling 7-day leaderboard. `others` are the rivals' scores (simulated until there is a backend). */
export function buildLeaderboard(myScore: number, others: { id: string; name: string; score: number }[], held: Record<string, number>): Row[] {
  const rows: Row[] = [{ id: ME, name: 'You', score: myScore, cells: held[ME] ?? 0, isMe: true }, ...others.map((o) => ({ ...o, cells: held[o.id] ?? 0, isMe: false }))];
  return rows.sort((a, b) => b.score - a.score || b.cells - a.cells || a.name.localeCompare(b.name));
}
