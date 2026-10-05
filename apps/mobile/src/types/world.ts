export type TerritoryState = 'unexplored' | 'explored' | 'self' | 'other' | 'contested' | 'quest';

export type HexCellProperties = {
  id: string;
  state: TerritoryState;
  /** 1 = unresolved (fogged), 0 = resolved. Drives the fog layers. */
  fog: 0 | 1;
  /** 1 for the cell the player stands in. */
  current: 0 | 1;
  biodiversity: number;
  discoveries: number;
};
