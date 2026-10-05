export type Sighting = {
  speciesId: string;
  cellId: string;
  at: number;
  points: number;
  /** First ever sighting of this species by the player. */
  first: boolean;
  /** Player had no presence in the cell before this sighting. */
  newCell: boolean;
};
export type Bonus = { at: number; points: number; label: string };
