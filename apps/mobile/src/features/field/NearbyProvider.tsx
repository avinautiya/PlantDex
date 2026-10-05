import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
};
const Ctx = createContext<Nearby | null>(null);
const CACHE_MS = 24 * 3_600_000, WIND_MS = 30 * 60_000;
const sinceTwoYears = () => { const d = new Date(); d.setFullYear(d.getFullYear() - 2); return d.toISOString().slice(0, 10); };

/** Plant hotspots and wind around the player. Fetches once per ~1 km area and caches for 12 hours. */
export function NearbyProvider({ coordinate, live, children }: { coordinate: [number, number]; live: boolean; children: ReactNode }) {
  const { rewardOnce, notify } = useGame();
  const [obs, setObs] = useState<Obs[]>([]);
  const [names, setNames] = useState<string[]>([]);
  const [status, setStatus] = useState<Nearby['status']>('loading');
  const [wind, setWind] = useState<Wind>(CALM);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [guideId, setGuideId] = useState<string | null>(null);
  // one fetch per ~2 km tile; walking around inside it never refetches
  const area = areaOf(coordinate[1], coordinate[0]).key;

  useEffect(() => {
    let alive = true;
    const a = areaOf(coordinate[1], coordinate[0]);
    const key = `plantdex.nearby3.${a.key}`;
    (async () => {
      let cached: { at: number; obs: Obs[]; names?: string[] } | null = null;
      try { const t = await loadText(key); cached = t ? JSON.parse(t) : null; } catch { cached = null; }
      if (cached && Array.isArray(cached.obs) && alive) { setObs(cached.obs); setNames(Array.isArray(cached.names) ? cached.names : []); setStatus('ok'); }
      if (cached && Date.now() - cached.at < CACHE_MS) return;
      // two calls per ~2 km tile per day: recent sightings (for hotspots) and the area's species list (for scan evidence)
      const json = await budgetedJson('inat', nearbyUrl(a.lat, a.lng, sinceTwoYears()));
      if (!alive) return;
      if (json === null) { if (!cached) setStatus('offline'); return; }
      const list = parseObservations(json);
      const counts = parseSpeciesCounts(await budgetedJson('inat', speciesCountsUrl(a.lat, a.lng)));
      if (!alive) return;
      setObs(list); setNames(counts); setStatus('ok');
      void saveText(key, JSON.stringify({ at: Date.now(), obs: list, names: counts }));
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [area]);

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

  const hotspots = useMemo(() => buildHotspots(obs), [obs]);
  const nearbySci = useMemo(() => (status === 'ok' ? new Set([...names, ...obs.map((o) => o.sci.toLowerCase())]) : null), [obs, names, status]);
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
    status, spots, wind, nearbySci,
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
