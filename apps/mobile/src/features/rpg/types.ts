export type Dir = 'up' | 'down' | 'left' | 'right';
/** Rock-paper-scissors: ROOT beats LEAF, LEAF beats BLOOM, BLOOM beats ROOT. */
export type Type = 'ROOT' | 'LEAF' | 'BLOOM';
export type RegionId = 'prairie' | 'timbers' | 'creek' | 'town';

export type Companion = { uid: string; speciesId: string; level: number; xp: number; hp: number };
export type Pos = { map: string; x: number; y: number; dir: Dir };
export type QuestState = 'active' | 'done';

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
  /** Seed packs: heal 50% in battle. Earned outdoors and bought in the shop. */
  seeds: number;
  /** Currency earned in battles. */
  dew: number;
  /** Other items: nectar, key items, guardian seeds. */
  items: Record<string, number>;
  /** Story flags. */
  flags: Record<string, true>;
  quests: Record<string, QuestState>;
  /** Opened chests, cleared obstacles: "map:x,y". */
  opened: string[];
  chapter: number;
  difficulty: Difficulty;
  /** One entry per battle won or plant befriended (used by quests). */
  wins: { at: number }[];
  steps: number;
  /** True once the story is complete. */
  finished: boolean;
  uidSeq: number;
};

export type Difficulty = 'easy' | 'normal' | 'hard';

export type MoveKind = 'damage' | 'drain' | 'heal' | 'weaken' | 'fortify' | 'entangle' | 'wilt';
export type MoveDef = { id: string; name: string; type: Type; kind: MoveKind; power: number; pp: number; unlock: number; note: string };
export type MoveState = MoveDef & { left: number };
/** wilt: loses health each turn. tangle: may lose its turn. */
export type Status = { kind: 'wilt' | 'tangle'; turns: number };

export type Fighter = {
  uid: string; speciesId: string; name: string; level: number;
  hp: number; maxHp: number; atk: number; type: Type;
  mends: number; guard: boolean;
  moves: MoveState[];
  /** -2..+2 stages that scale attack and defence. */
  atkStage: number; defStage: number;
  status: Status | null;
  bloomed: boolean;
};
