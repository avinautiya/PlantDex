import type { Species } from '../dex/species';

/**
 * How believable one observation is, from 0 to 100, built only from things the app can check:
 * whether the species has really been recorded nearby (iNaturalist data already on the device),
 * whether it is in season, whether the player checked its field marks, and whether there is a fresh photo.
 * Strong evidence confirms a log at once; weak evidence is flagged for review and earns less.
 */
export type EvidenceIn = {
  species: Pick<Species, 'sci' | 'season'>;
  month: number;
  /** Lower-case scientific names recorded within ~3 km, or null when there is no nearby data (offline). */
  nearby: ReadonlySet<string> | null;
  marksChecked: number;
  marksTotal: number;
  photo: 'none' | 'old' | 'fresh';
};
export type EvidencePart = { key: 'nearby' | 'season' | 'marks' | 'photo'; label: string; got: number; max: number; tip: string };
export type Evidence = { score: number; tier: 'strong' | 'fair' | 'weak'; parts: EvidencePart[] };

export const STRONG = 70, FAIR = 40;
const genus = (sci: string) => sci.toLowerCase().split(' ')[0];

export function evidence(e: EvidenceIn): Evidence {
  const sci = e.species.sci.toLowerCase();
  const near = e.nearby === null ? 12 : e.nearby.has(sci) ? 30 : [...e.nearby].some((n) => genus(n) === genus(sci)) ? 15 : 0;
  const season = e.species.season.includes(e.month) ? 15 : 0;
  const marks = e.marksTotal ? Math.round((Math.min(e.marksChecked, e.marksTotal) / e.marksTotal) * 25) : 0;
  const photo = e.photo === 'fresh' ? 30 : e.photo === 'old' ? 10 : 0;
  const parts: EvidencePart[] = [
    { key: 'nearby', label: e.nearby === null ? 'No nearby data (offline)' : near === 30 ? 'Recorded near here before' : near === 15 ? 'Relatives recorded near here' : 'Never recorded near here', got: near, max: 30, tip: 'Rare for this area? A photo will help it count.' },
    { key: 'season', label: season ? 'In season now' : 'Out of season', got: season, max: 15, tip: 'Unusual for this month: double-check.' },
    { key: 'marks', label: `Field marks checked ${Math.min(e.marksChecked, e.marksTotal)}/${e.marksTotal}`, got: marks, max: 25, tip: 'Tick each feature you can see.' },
    { key: 'photo', label: photo === 30 ? 'Fresh photo' : photo === 10 ? 'Older photo' : 'No photo', got: photo, max: 30, tip: 'Snap a photo for +30.' },
  ];
  const score = near + season + marks + photo;
  return { score, tier: score >= STRONG ? 'strong' : score >= FAIR ? 'fair' : 'weak', parts };
}

/** Points scale with evidence: weak logs earn half, strong logs earn a bonus on top. */
export const evidencePoints = (base: number, ev: Evidence) => (ev.tier === 'weak' ? Math.round(base / 2) : ev.tier === 'strong' ? base + 10 : base);
/** Chance the (simulated) community confirms a log, from its evidence and the player's own confidence. */
export const confirmChance = (score: number, confidence: 'sure' | 'likely' | 'unsure') => Math.max(0.15, Math.min(0.97, 0.35 + score / 160 - (confidence === 'unsure' ? 0.25 : confidence === 'likely' ? 0.08 : 0)));
