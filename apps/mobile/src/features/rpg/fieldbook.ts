import { REGIONS, REGION_ORDER } from './encounter';
import { maxHpOf as maxHp } from './stats';
import type { RegionId, RpgState } from './types';

/** Exploration is counted by small areas, so pacing in one spot cannot fill the book. */
const ZONE_SIZE = 5;
const SURVEY = 'survey:';
const STAMP = 'stamp:';
const REGION_SIZE = { w: 26, h: 40 };

export type TrailReward = { dew: number; seeds: number; nectar: number };
export type TrailChallenge = {
  id: string;
  region: RegionId | 'greenwood';
  title: string;
  hint: string;
  value: number;
  goal: number;
  ready: boolean;
  claimed: boolean;
  reward: TrailReward;
};
export type TrailRank = { title: string; stamps: number; next: number | null; total: number };

const isRegion = (id: string): id is RegionId => REGION_ORDER.includes(id as RegionId);
const surveyKey = (region: RegionId, x: number, y: number) => `${SURVEY}${region}:${Math.floor(x / ZONE_SIZE)},${Math.floor(y / ZONE_SIZE)}`;

/** Called only after a successful outdoor step. Keys fit the existing save format. */
export function recordTrailStep(s: RpgState, mapId: string, x: number, y: number): RpgState {
  if (!s.started || !isRegion(mapId) || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= REGION_SIZE.w || y >= REGION_SIZE.h) return s;
  const key = surveyKey(mapId, x, y);
  return s.flags[key] ? s : { ...s, flags: { ...s.flags, [key]: true } };
}

/** Only canonical survey keys count; malformed imported flags never manufacture stamps. */
export function surveyedZones(s: RpgState, region: RegionId): number {
  let n = 0;
  for (let y = 0; y < REGION_SIZE.h; y += ZONE_SIZE) {
    for (let x = 0; x < REGION_SIZE.w; x += ZONE_SIZE) if (s.flags[surveyKey(region, x, y)]) n++;
  }
  return n;
}

const unique = (list: string[]) => new Set(list).size;
const flagCount = (s: RpgState, prefix: string) => Object.keys(s.flags).filter((k) => k.startsWith(prefix)).length;
const reward = (dew: number, seeds = 0, nectar = 0): TrailReward => ({ dew, seeds, nectar });

/** A permanent fieldbook, not a timer: every region rewards looking past its main path. */
export function fieldbook(s: RpgState): TrailChallenge[] {
  const cards: TrailChallenge[] = [];
  const card = (id: string, region: TrailChallenge['region'], title: string, hint: string, value: number, goal: number, loot: TrailReward) => {
    const claimed = !!s.flags[`${STAMP}${id}`];
    cards.push({ id, region, title, hint, value: Math.min(goal, Math.max(0, value)), goal, claimed, ready: s.started && !claimed && value >= goal, reward: loot });
  };
  for (const region of REGION_ORDER) {
    const name = { prairie: 'Prairie', timbers: 'Timbers', creek: 'Creek', town: 'Town' }[region];
    const nativeIds = new Set(REGIONS[region].natives);
    const owned = unique(s.roster.filter((c) => nativeIds.has(c.speciesId)).map((c) => c.speciesId));
    const supplies = unique(s.opened.filter((key) => key.startsWith(`pk:${region}-p`)));
    const caches = flagCount(s, `trail_cache:${region}:`);
    card(`${region}.roamer`, region, `${name} wanderer`, 'Visit 6 different areas. Leave the main path and look around.', surveyedZones(s, region), 6, reward(35, 1));
    card(`${region}.friends`, region, 'A living collection', `Befriend 4 kinds of plant found in ${REGIONS[region].title}.`, owned, 4, reward(60, 2));
    card(`${region}.forager`, region, 'Nothing left behind', 'Collect 5 glowing supplies from the ground.', supplies, 5, reward(45, 1, 1));
    card(`${region}.secrets`, region, 'Off the beaten trail', 'Find 2 hidden trail caches beyond the main path.', caches, 2, reward(75, 0, 2));
    card(`${region}.keeper`, region, `${name} keeper`, 'Defeat the habitat guardian and bring this place back to life.', s.restored.includes(region) ? 1 : 0, 1, reward(100, 2, 1));
  }
  card('greenwood.pages', 'greenwood', 'The missing pages', 'Find all 5 pages of Elder Moss\'s lost journal.', [1, 2, 3, 4, 5].filter((n) => s.flags[`note${n}`]).length, 5, reward(150, 0, 3));
  card('greenwood.neighbors', 'greenwood', 'More than a hero', 'Finish 4 side quests for the people of Greenwood.', Object.entries(s.quests).filter(([id, q]) => id !== 'vault' && id !== 'checkpoint' && q === 'done').length, 4, reward(120, 3, 1));
  card('greenwood.collection', 'greenwood', 'A wild little world', 'Befriend 20 different plant species.', unique(s.roster.map((c) => c.speciesId)), 20, reward(180, 3, 2));
  card('greenwood.surveyor', 'greenwood', 'Every trail leads somewhere', 'Survey 12 different areas in each of the 4 habitats.', REGION_ORDER.filter((r) => surveyedZones(s, r) >= 12).length, 4, reward(200, 4, 2));
  return cards;
}

/** Claims are checked again against current state; repeated or forged claims are harmless. */
export function claimChallenge(s: RpgState, id: string): { state: RpgState; reward: TrailReward; title: string } | null {
  const challenge = fieldbook(s).find((c) => c.id === id);
  if (!challenge?.ready) return null;
  const loot = challenge.reward;
  return {
    state: {
      ...s,
      flags: { ...s.flags, [`${STAMP}${id}`]: true },
      dew: Math.min(99999, s.dew + loot.dew),
      seeds: Math.min(999, s.seeds + loot.seeds),
      items: { ...s.items, nectar: Math.min(999, (s.items.nectar ?? 0) + loot.nectar) },
    },
    reward: loot,
    title: challenge.title,
  };
}

/** Recognised card IDs only: future save flags cannot inflate the badge rank. */
export function trailRank(s: RpgState): TrailRank {
  const cards = fieldbook(s), stamps = cards.filter((c) => c.claimed).length;
  const ranks = [
    { at: 0, title: 'Trail beginner' }, { at: 4, title: 'Pathfinder' },
    { at: 10, title: 'Wild friend' }, { at: 16, title: 'Habitat keeper' },
    { at: 24, title: 'Greenwood legend' },
  ];
  const rank = [...ranks].reverse().find((r) => stamps >= r.at)!;
  return { title: rank.title, stamps, next: ranks.find((r) => r.at > stamps)?.at ?? null, total: cards.length };
}

export type CampRecipe = { id: 'rest' | 'nectar'; title: string; hint: string; dew: number; seeds: number; available: boolean };

/** A modest resource sink for longer expeditions. Resting at home remains free. */
export function campRecipes(s: RpgState): CampRecipe[] {
  const tired = s.party.some((uid) => {
    const plant = s.roster.find((c) => c.uid === uid);
    return plant && plant.hp < maxHp(plant.speciesId, plant.level);
  });
  return [
    { id: 'rest', title: 'Camp tea', hint: 'Restore your active team before continuing the trail.', dew: 35, seeds: 0, available: s.started && tired && s.dew >= 35 },
    { id: 'nectar', title: 'Brew nectar', hint: 'Turn 2 seed packs and 20 dew into 1 nectar.', dew: 20, seeds: 2, available: s.started && s.dew >= 20 && s.seeds >= 2 && (s.items.nectar ?? 0) < 999 },
  ];
}

export function craftAtCamp(s: RpgState, id: CampRecipe['id']): RpgState | null {
  const recipe = campRecipes(s).find((r) => r.id === id);
  if (!recipe?.available) return null;
  const party = new Set(s.party);
  return {
    ...s, dew: s.dew - recipe.dew, seeds: s.seeds - recipe.seeds,
    roster: id === 'rest' ? s.roster.map((c) => party.has(c.uid) ? { ...c, hp: maxHp(c.speciesId, c.level) } : c) : s.roster,
    items: id === 'nectar' ? { ...s.items, nectar: (s.items.nectar ?? 0) + 1 } : s.items,
  };
}
