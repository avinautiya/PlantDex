import type { Form } from '../dex/fieldGuide';
import type { Status } from '../dex/species';

/** A rule is plain data, so new quests (local or remote) need no code. Add a new `type` only for new mechanics. */
export type Target = { ring: number; slot: number };
export type Rule =
  | { type: 'log_any'; count: number }
  | { type: 'log_status'; status: Status; count: number }
  | { type: 'log_rarity'; min: 1 | 2 | 3; count: number }
  | { type: 'log_species'; speciesIds: string[]; count: number }
  | { type: 'log_family'; family: string; count: number }
  | { type: 'log_form'; form: Form; count: number }
  | { type: 'log_in_season'; count: number }
  | { type: 'log_new_species'; count: number }
  | { type: 'log_new_cells'; count: number }
  | { type: 'log_distinct_species'; count: number }
  | { type: 'log_distinct_families'; count: number }
  | { type: 'log_in_target'; target: Target; count: number }
  | { type: 'claim_cells'; count: number }
  | { type: 'adventure_nodes'; count: number };

export type Scope = 'daily' | 'weekly' | 'event';
export type QuestDef = {
  id: string;
  scope: Scope;
  title: string;
  desc: string;
  /** Extra clue shown on the card (used by hunts). */
  hint?: string;
  reward: number;
  rule: Rule;
  /** Epoch ms; for daily/weekly quests these are the generated window. */
  startsAt: number;
  endsAt: number;
};
export type QuestProgress = { value: number; goal: number; done: boolean };
