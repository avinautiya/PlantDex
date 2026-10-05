export type TerritoryState = 'unexplored' | 'explored' | 'self' | 'other' | 'contested';

export type HexCellProperties = {
  id: string;
  state: TerritoryState;
  /** 1 = unresolved (fogged for this player), 0 = resolved. Drives the fog layers. */
  fog: 0 | 1;
  /** 1 for the cell the player stands in. */
  current: 0 | 1;
  /** 1 when an active quest points at this cell. */
  quest: 0 | 1;
  /** The player's influence in this cell. */
  mine: number;
  /** Strongest rival here (name and influence), if any. */
  rivalName: string;
  rivalPts: number;
  biodiversity: number;
  discoveries: number;
};
