export type Dir = 'up' | 'down' | 'left' | 'right';
/** Rock-paper-scissors: ROOT beats LEAF, LEAF beats BLOOM, BLOOM beats ROOT. */
export type Type = 'ROOT' | 'LEAF' | 'BLOOM';
export type RegionId = 'prairie' | 'timbers' | 'creek' | 'town';

export type Companion = { uid: string; speciesId: string; level: number; xp: number; hp: number };
export type Pos = { map: string; x: number; y: number; dir: Dir };

export type RpgState = {
  started: boolean;
  party: string[];
  roster: Companion[];
  pos: Pos;
  /** Blight plants defeated per region. */
  blight: Partial<Record<RegionId, number>>;
  /** Regions whose Blight Lord has been beaten. */
  restored: RegionId[];
  /** Guardian species saved. */
  saved: string[];
  trainers: string[];
  /** Species seen or befriended in adventure ("sketched"). */
  seen: string[];
  /** Earned by logging real plants outdoors. Heals 50% in battle. */
  seeds: number;
  /** One entry per battle won or plant befriended (used by quests). */
  wins: { at: number }[];
  steps: number;
  /** True once the whole preserve is saved. */
  finished: boolean;
  uidSeq: number;
};

export type Fighter = {
  uid: string; speciesId: string; name: string; level: number;
  hp: number; maxHp: number; atk: number; type: Type;
  mends: number; guard: boolean;
};
