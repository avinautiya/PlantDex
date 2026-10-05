export type Confidence = 'sure' | 'likely' | 'unsure';
export type Stage = 'budding' | 'flowering' | 'fruiting' | 'leafy' | 'color' | 'dormant';
export type Abundance = 'one' | 'few' | 'many';
/** pending: awaiting community review. needs_id: the observer was unsure. disputed: the community suggests another species. */
export type Verification = 'pending' | 'confirmed' | 'needs_id' | 'disputed';

/** One logged plant. Only the H3 cell is stored, never exact GPS. */
export type Sighting = {
  id: string;
  speciesId: string;
  cellId: string;
  at: number;
  points: number;
  /** First ever sighting of this species by the player. */
  first: boolean;
  /** Player had no presence in the cell before this sighting. */
  newCell: boolean;
  confidence?: Confidence;
  stage?: Stage | null;
  /** Planted or cultivated rather than wild. */
  cultivated?: boolean;
  abundance?: Abundance;
  note?: string;
  photoUri?: string | null;
  status?: Verification;
  /** Evidence score 0-100 at the time of logging (nearby records, season, field marks, photo). */
  evidence?: number;
  /** Species the community proposes when status is 'disputed'. */
  suggestedId?: string;
};
export type Bonus = { at: number; points: number; label: string };

export const STAGE_LABEL: Record<Stage, string> = { budding: 'BUDDING', flowering: 'FLOWERING', fruiting: 'FRUITING / SEEDING', leafy: 'LEAFY', color: 'FALL COLOR', dormant: 'DORMANT / BARE' };
export const CONF_LABEL: Record<Confidence, string> = { sure: 'SURE', likely: 'PROBABLY', unsure: 'NOT SURE' };
export const ABUNDANCE_LABEL: Record<Abundance, string> = { one: 'ONE', few: 'A FEW', many: 'MANY' };
