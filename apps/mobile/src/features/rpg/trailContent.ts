import type { RegionId } from './types';

/** Authored destinations on short branches off each habitat's main trail. */
export const TRAIL_LANDMARKS = {
  prairie: { name: 'The Humming Orchard', npc: 'marnie', person: 'Marnie', avatar: 'panda', y: 32, floor: 'F', props: [{ scene: 'bee_cache', tile: 'C', dx: 1, dy: -1 }] },
  timbers: { name: 'The Listening Stones', npc: 'ori', person: 'Ori', avatar: 'rabbit', y: 24, floor: '.', props: [{ scene: 'echo_root', tile: 'P', dx: -2, dy: -1 }, { scene: 'echo_leaf', tile: 'P', dx: 0, dy: -1 }, { scene: 'echo_bloom', tile: 'P', dx: 2, dy: -1 }] },
  creek: { name: 'The Bottle Landing', npc: 'nell', person: 'Nell', avatar: 'otter', y: 28, floor: '=', props: [{ scene: 'bottle_letter', tile: 'S', dx: 1, dy: -1 }] },
  town: { name: 'The Lantern Garden', npc: 'tansy', person: 'Tansy', avatar: 'tabby', y: 24, floor: 'r', props: [{ scene: 'roof_garden', tile: 'G', dx: 1, dy: -1 }] },
} as const satisfies Record<RegionId, {
  name: string; npc: string; person: string; avatar: 'panda' | 'rabbit' | 'otter' | 'tabby'; y: number; floor: string;
  props: readonly { scene: string; tile: string; dx: number; dy: number }[];
}>;

export const TRAIL_TRIALS: Record<RegionId, { name: string; tip: string; species: string[] }> = {
  prairie: { name: 'Clover’s First Stand', tip: 'Two friends. No Blight. Learn when to guard and when to switch.', species: ['bluestem', 'bluebonnet'] },
  timbers: { name: 'The Shade Trial', tip: 'A sturdy ROOT lead can still lose to a well-timed BLOOM move.', species: ['postoak', 'turkscap', 'redbud'] },
  creek: { name: 'The River Relay', tip: 'A balanced team survives where one strong plant cannot.', species: ['buroak', 'starhibiscus', 'cedarelm'] },
  town: { name: 'The Pocket Garden Cup', tip: 'Win with the plants you grew to trust. The city is watching.', species: ['liveoak', 'bluesage', 'winecup'] },
};
