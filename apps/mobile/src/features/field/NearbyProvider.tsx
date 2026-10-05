import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { loadText, saveText } from '../../lib/storage';
import { useGame } from '../game/GameProvider';
import { trackEvent } from '../../lib/analytics';
import { ARRIVE_M, areaOf, buildHotspots, nearbyUrl, parseObservations, parseSpeciesCounts, speciesCountsUrl, towards, type Hotspot, type Obs } from './nearby';
import { budgetedJson } from './apiBudget';
import { CALM, parseWind, windUrl, type Wind } from './wind';

export type Spot = Hotspot & { m: number; dir: string; deg: number };
type Nearby = {
  status: 'loading' | 'ok' | 'offline';
  spots: Spot[];
  wind: Wind;
  selected: Spot | null;
  guided: Spot | null;
  select: (id: string | null) => void;
  guide: (id: string | null) => void;
  /** Lower-case scientific names recorded around here, for scan evidence; null when there is no data yet. */
  nearbySci: ReadonlySet<string> | null;
  /** The map is looking here: load plant hotspots for this area too (cached, one call per new area). */
  viewAt: (lat: number, lng: number) => void;
};
const Ctx = createContext<Nearby | null>(null);
const CACHE_MS = 24 * 3_600_000, WIND_MS = 30 * 60_000, MAX_VIEW_TILES = 48;
type TileData = { at: number; obs: Obs[]; names: string[] };
const sinceTwoYears = () => { const d = new Date(); d.setFullYear(d.getFullYear() - 2); return d.toISOString().slice(0, 10); };

/** Plant hotspots and wind around the player. Fetches once per ~4 km tile and caches for 24 hours. */
export function NearbyProvider({ coordinate, live, children }: { coordinate: [number, number]; live: boolean; children: ReactNode }) {
  const { rewardOnce, notify } = useGame();
  const [tiles, setTiles] = useState<Record<string, TileData>>({});
  const [status, setStatus] = useState<Nearby['status']>('loading');
  const [wind, setWind] = useState<Wind>(CALM);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [guideId, setGuideId] = useState<string | null>(null);
  const inFlight = useRef(new Set<string>());
  const asked = useRef(new Set<string>());
  // one fetch per ~2 km tile; walking around inside it never refetches
  const area = areaOf(coordinate[1], coordinate[0]).key;

  /** One 4 km tile of sightings. The player's own tile also gets the species list used as scan evidence. */
  const loadTile = useCallback(async (lat: number, lng: number, withNames: boolean): Promise<void> => {
    const a = areaOf(lat, lng), key = `plantdex.nearby4.${a.key}`;
    if (inFlight.current.has(`${a.key}:${withNames}`)) return;
    inFlight.current.add(`${a.key}:${withNames}`);
    try {
      let cached: TileData | null = null;
      try { const t = await loadText(key); cached = t ? (JSON.parse(t) as TileData) : null; } catch { cached = null; }
      if (cached && Array.isArray(cached.obs)) { const c = cached; setTiles((t) => ({ ...t, [a.key]: { at: c.at, obs: c.obs, names: Array.isArray(c.names) ? c.names : [] } })); setStatus('ok'); }
      const fresh = !!cached && Date.now() - cached.at < CACHE_MS;
      const haveNames = !!cached && Array.isArray(cached.names) && cached.names.length > 0;
      if (fresh && (!withNames || haveNames)) return;
      let list = cached?.obs ?? [], at = cached?.at ?? 0;
      if (!fresh) {
        const json = await budgetedJson('inat', nearbyUrl(a.lat, a.lng, sinceTwoYears()));
        if (json === null) { if (!cached) setStatus((s) => (s === 'ok' ? s : 'offline')); return; }
        list = parseObservations(json); at = Date.now();
      }
      let names = cached?.names ?? [];
      if (withNames && !haveNames) names = parseSpeciesCounts(await budgetedJson('inat', speciesCountsUrl(a.lat, a.lng)));
      setTiles((t) => ({ ...t, [a.key]: { at, obs: list, names } })); setStatus('ok');
      void saveText(key, JSON.stringify({ at, obs: list, names }));
    } finally { inFlight.current.delete(`${a.key}:${withNames}`); }
  }, []);

  useEffect(() => { void loadTile(coordinate[1], coordinate[0], true); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [area]);

  const viewAt = useCallback((lat: number, lng: number) => {
    const k = areaOf(lat, lng).key;
    if (asked.current.has(k) || asked.current.size >= MAX_VIEW_TILES) return;
    asked.current.add(k);
    void loadTile(lat, lng, false);
  }, [loadTile]);

  const here = tiles[area];

  useEffect(() => {
    let alive = true;
    const a = areaOf(coordinate[1], coordinate[0]);
    const key = `plantdex.wind.${a.key}`;
    const load = async () => {
      try { const t = await loadText(key); const c = t ? (JSON.parse(t) as { at: number; w: Wind }) : null; if (c && Date.now() - c.at < WIND_MS) { if (alive) setWind(c.w); return; } } catch { /* fetch below */ }
      const w = parseWind(await budgetedJson('wind', windUrl(a.lat, a.lng)));
      if (alive && w) { setWind(w); void saveText(key, JSON.stringify({ at: Date.now(), w })); }
    };
    void load();
    const t = setInterval(load, WIND_MS);
    return () => { alive = false; clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [area]);

  // hotspots are picked per 4 km tile (the busiest 24 of each), so every area the map has looked at keeps its own;
  // a spot on a tile border can appear in two tiles, so keep the better-supported copy
  const hotspots = useMemo(() => {
    const byId = new Map<string, Hotspot>();
    for (const t of Object.values(tiles)) for (const h of buildHotspots(t.obs, 24)) { const cur = byId.get(h.id); if (!cur || cur.count < h.count) byId.set(h.id, h); }
    return [...byId.values()];
  }, [tiles]);
  const nearbySci = useMemo(() => (status === 'ok' && here ? new Set([...here.names, ...here.obs.map((o) => o.sci.toLowerCase())]) : null), [here, status]);
  const spots = useMemo<Spot[]>(() => hotspots.map((h) => ({ ...h, ...towards(coordinate, [h.lng, h.lat]) })).sort((a, b) => a.m - b.m), [hotspots, coordinate]);
  const guided = spots.find((s) => s.id === guideId) ?? null;

  // arriving at a guided hotspot: tell the player what to look for, and pay a small bonus once a day (real GPS only)
  const arrived = useRef<string | null>(null);
  useEffect(() => {
    if (!guided || guided.m > ARRIVE_M || arrived.current === guided.id) return;
    arrived.current = guided.id;
    const look = guided.species.slice(0, 3).map((x) => x.common.replace(/\b\w/g, (c) => c.toUpperCase())).join(', ');
    if (live) rewardOnce(`hotspot:${guided.id}:${new Date().toISOString().slice(0, 10)}`, 15, `Reached a plant hotspot. Look for ${look}`);
    else notify(`You reached the hotspot. Look for ${look}.`, 'good');
  }, [guided, live, rewardOnce, notify]);

  const value: Nearby = {
    status, spots, wind, nearbySci, viewAt,
    selected: spots.find((s) => s.id === selectedId) ?? null, guided,
    select: setSelectedId,
    guide: (id) => { arrived.current = null; setGuideId(id); if (id) trackEvent('hotspot-guide'); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNearby() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useNearby outside NearbyProvider');
  return v;
}
