import { cellToLatLng, latLngToCell } from 'h3-js';
import { SPECIES } from '../dex/species';
import { metres } from '../game/progress';

/**
 * Real plant records near the player, from iNaturalist's public API (research-grade, community-verified).
 * Privacy: the player's position is rounded to ~1 km before it leaves the device, and records whose
 * location iNaturalist obscures (rare or sensitive species) are dropped.
 */
export type Obs = { id: number; lat: number; lng: number; sci: string; common: string; date: string; photo: string | null };
export type HotspotSpecies = { sci: string; common: string; n: number; dexId: string | null; photo: string | null };
export type Hotspot = { id: string; lat: number; lng: number; count: number; species: HotspotSpecies[]; latest: string };

export const HOTSPOT_RES = 9; // ~0.1 km² cells: a park corner, a creek bend, a block of yards
export const SEARCH_KM = 6; // doubled so orbs reach twice as far (was 3)
/** Two decimals of a degree is roughly 1.1 km: enough to find a neighbourhood, not a house. */
export const roundCoord = (v: number) => Math.round(v * 100) / 100;
/** Data is fetched per ~4 km tile (0.04 degrees), centred on the tile, so moving around a neighbourhood never triggers a refetch. */
export const AREA_DEG = 0.04;
export function areaOf(lat: number, lng: number): { key: string; lat: number; lng: number } {
  const i = Math.floor(lat / AREA_DEG), j = Math.floor(lng / AREA_DEG);
  return { key: `${i}:${j}`, lat: roundCoord((i + 0.5) * AREA_DEG), lng: roundCoord((j + 0.5) * AREA_DEG) };
}

const BY_SCI = new Map(SPECIES.map((s) => [s.sci.toLowerCase(), s.id]));
const BY_GENUS_SPECIES = new Map(SPECIES.map((s) => [s.sci.toLowerCase().split(' ').slice(0, 2).join(' '), s.id]));
/** PlantDex entry for an iNaturalist name (exact, or same genus and species ignoring variety). */
export function matchSpecies(sci: string): string | null {
  const k = sci.toLowerCase();
  return BY_SCI.get(k) ?? BY_GENUS_SPECIES.get(k.split(' ').slice(0, 2).join(' ')) ?? null;
}

export function nearbyUrl(lat: number, lng: number, since: string): string {
  const q = new URLSearchParams({
    lat: String(roundCoord(lat)), lng: String(roundCoord(lng)), radius: String(SEARCH_KM),
    iconic_taxa: 'Plantae', quality_grade: 'research', geoprivacy: 'open', taxon_geoprivacy: 'open',
    d1: since, per_page: '200', order_by: 'observed_on', order: 'desc',
  });
  return `https://api.inaturalist.org/v1/observations?${q.toString()}`;
}

/** Every species recorded in the area (top 500 by count): the reference list for checking whether a log is plausible here. */
export function speciesCountsUrl(lat: number, lng: number): string {
  const q = new URLSearchParams({ lat: String(roundCoord(lat)), lng: String(roundCoord(lng)), radius: String(SEARCH_KM), iconic_taxa: 'Plantae', quality_grade: 'research', geoprivacy: 'open', per_page: '500' });
  return `https://api.inaturalist.org/v1/observations/species_counts?${q.toString()}`;
}
export function parseSpeciesCounts(json: unknown): string[] {
  const r = (json as { results?: { taxon?: { name?: string } }[] } | null)?.results;
  return Array.isArray(r) ? r.map((x) => x?.taxon?.name).filter((n): n is string => typeof n === 'string').map((n) => n.toLowerCase()) : [];
}

type RawObs = { id?: number; location?: string; obscured?: boolean; observed_on?: string; taxon?: { name?: string; preferred_common_name?: string; rank?: string }; photos?: { url?: string }[] };
/** Turns an API page into clean records; anything malformed, obscured or not identified to species is skipped. */
export function parseObservations(json: unknown): Obs[] {
  const results = (json as { results?: RawObs[] } | null)?.results;
  if (!Array.isArray(results)) return [];
  const out: Obs[] = [];
  for (const o of results) {
    if (!o || o.obscured || !o.location || !o.taxon?.name || (o.taxon.rank && o.taxon.rank !== 'species' && o.taxon.rank !== 'variety' && o.taxon.rank !== 'subspecies')) continue;
    const [la, ln] = o.location.split(',').map(Number);
    if (!Number.isFinite(la) || !Number.isFinite(ln)) continue;
    const url = o.photos?.[0]?.url;
    out.push({ id: o.id ?? out.length, lat: la, lng: ln, sci: o.taxon.name, common: o.taxon.preferred_common_name ?? o.taxon.name, date: o.observed_on ?? '', photo: typeof url === 'string' && url.startsWith('https://') ? url : null });
  }
  return out;
}

/** Groups records into small cells; the busiest cells with the most kinds of plant come first. */
export function buildHotspots(obs: Obs[], max = 12): Hotspot[] {
  const cells = new Map<string, Obs[]>();
  for (const o of obs) { const c = latLngToCell(o.lat, o.lng, HOTSPOT_RES); cells.set(c, [...(cells.get(c) ?? []), o]); }
  const spots: Hotspot[] = [];
  for (const [id, list] of cells) {
    if (list.length < 2) continue;
    const bySci = new Map<string, HotspotSpecies>();
    for (const o of list) {
      const cur = bySci.get(o.sci);
      if (cur) { cur.n += 1; if (!cur.photo) cur.photo = o.photo; } else bySci.set(o.sci, { sci: o.sci, common: o.common, n: 1, dexId: matchSpecies(o.sci), photo: o.photo });
    }
    const species = [...bySci.values()].sort((a, b) => Number(!!b.dexId) - Number(!!a.dexId) || b.n - a.n);
    const [lat, lng] = cellToLatLng(id);
    spots.push({ id, lat, lng, count: list.length, species, latest: list.map((o) => o.date).sort().pop() ?? '' });
  }
  return spots.sort((a, b) => b.species.length - a.species.length || b.count - a.count).slice(0, max);
}

const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
/** Distance in metres and an 8-point compass direction from one [lng, lat] to another. */
export function towards(from: [number, number], to: [number, number]): { m: number; dir: string; deg: number } {
  const dy = to[1] - from[1], dx = (to[0] - from[0]) * Math.cos((from[1] * Math.PI) / 180);
  const deg = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
  return { m: metres(from, to), dir: DIRS[Math.round(deg / 45) % 8], deg };
}
export const fmtDistance = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} M` : `${(m / 1000).toFixed(1)} KM`);
export const ARRIVE_M = 60;

