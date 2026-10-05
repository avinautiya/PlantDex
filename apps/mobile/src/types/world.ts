export type TerritoryState = 'unexplored' | 'explored' | 'self' | 'other' | 'contested' | 'selected';

export type HexCellProperties = {
  id: string;
  state: Exclude<TerritoryState, 'selected'>;
  biodiversity: number;
  discoveries: number;
};
