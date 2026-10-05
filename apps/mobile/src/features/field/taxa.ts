/** Search every plant on iNaturalist (taxon 47126 = Plantae), for species PlantDex does not cover. */
export type Taxon = { id: number; sci: string; common: string; rank: string; photo: string | null; obs: number };
const PLANTAE = 47126;
const RANKS = new Set(['species', 'subspecies', 'variety', 'form', 'hybrid', 'genus']);

export const taxaUrl = (q: string) => `https://api.inaturalist.org/v1/taxa/autocomplete?${new URLSearchParams({ q: q.trim().slice(0, 60), taxon_id: String(PLANTAE), per_page: '12' }).toString()}`;

type Raw = { id?: number; name?: string; preferred_common_name?: string; rank?: string; iconic_taxon_name?: string; observations_count?: number; default_photo?: { square_url?: string } };
export function parseTaxa(json: unknown): Taxon[] {
  const r = (json as { results?: Raw[] } | null)?.results;
  if (!Array.isArray(r)) return [];
  return r.filter((t): t is Raw & { id: number; name: string } => !!t && typeof t.id === 'number' && typeof t.name === 'string' && t.iconic_taxon_name === 'Plantae' && RANKS.has(t.rank ?? ''))
    .map((t) => ({ id: t.id, sci: t.name, common: t.preferred_common_name ?? t.name, rank: t.rank ?? 'species', photo: t.default_photo?.square_url?.startsWith('https://') ? t.default_photo.square_url : null, obs: t.observations_count ?? 0 }));
}

/** Rarer plants (fewer records worldwide) are worth more; genus-level IDs are worth a little less. */
export function nichePoints(t: Taxon | null, photo: boolean): number {
  const base = !t ? 6 : t.obs < 1000 ? 20 : t.obs < 10000 ? 15 : 10;
  return base - (t && t.rank === 'genus' ? 3 : 0) + (photo ? 5 : 0);
}
export const nicheLabel = (t: Taxon | null) => (!t ? 'MYSTERY PLANT' : t.obs < 1000 ? 'RARE FIND' : t.obs < 10000 ? 'UNCOMMON' : 'COMMON');
