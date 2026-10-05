export type NodeKind = 'encounter' | 'survey' | 'trap' | 'boss';
export type AdvNode = { id: string; kind: NodeKind; title: string; speciesIds: string[]; maxMistakes: number };
export type Expedition = { id: string; title: string; tag: string; color: string; nodes: AdvNode[] };

export type Choice = { id: string; label: string };
export type Question = {
  kind: 'name' | 'mistake';
  speciesId: string;
  prompt: string;
  /** Notes or description to read. */
  clue: string;
  /** Show the plant as a silhouette (name questions) or full colour. */
  silhouette: boolean;
  choices: Choice[];
  answerId: string;
  /** Shown after answering. */
  explain: string;
};

export type AdvState = {
  energy: number;
  energyAt: number;
  stars: Record<string, number>;
  /** Species learned in adventure ("sketched"). Not the same as logged outdoors. */
  sketched: string[];
  points: number;
  log: { nodeId: string; at: number; stars: number }[];
};
