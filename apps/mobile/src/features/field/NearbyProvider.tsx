import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { loadText, saveText } from '../../lib/storage';
import { useGame } from '../game/GameProvider';
import { ARRIVE_M, buildHotspots, nearbyUrl, parseObservations, roundCoord, towards, type Hotspot, type Obs } from './nearby';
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
};
const Ctx = createContext<Nearby | null>(null);
const CACHE_MS = 12 * 3_600_000, WIND_MS = 15 * 60_000;
const sinceTwoYears = () => { const d = new Date(); d.setFullYear(d.getFullYear() - 2); return d.toISOString().slice(0, 10); };

/** Plant hotspots and wind around the player. Fetches once per ~1 km area and caches for 12 hours. */
export function NearbyProvider({ coordinate, live, children }: { coordinate: [number, number]; live: boolean; children: ReactNode }) {
  const { rewardOnce, notify } = useGame();
  const [obs, setObs] = useState<Obs[]>([]);
  const [status, setStatus] = useState<Nearby['status']>('loading');
  const [wind, setWind] = useState<Wind>(CALM);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [guideId, setGuideId] = useState<string | null>(null);
  const area = `${roundCoord(coordinate[1])},${roundCoord(coordinate[0])}`;

  useEffect(() => {
    let alive = true;
    const [lat, lng] = area.split(',').map(Number);
    const key = `plantdex.nearby.${area}`;
    (async () => {
      try {
        const cached = await loadText(key);
        if (cached) { const c = JSON.parse(cached) as { at: number; obs: Obs[] }; if (Date.now() - c.at < CACHE_MS && Array.isArray(c.obs)) { if (alive) { setObs(c.obs); setStatus('ok'); } return; } }
        const res = await fetch(nearbyUrl(lat, lng, sinceTwoYears()), { headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(String(res.status));
        const list = parseObservations(await res.json());
        if (!alive) return;
        setObs(list); setStatus('ok');
        void saveText(key, JSON.stringify({ at: Date.now(), obs: list }));
      } catch { if (alive) setStatus('offline'); }
    })();
    return () => { alive = false; };
  }, [area]);

  useEffect(() => {
    let alive = true;
    const [lat, lng] = area.split(',').map(Number);
    const load = async () => { try { const r = await fetch(windUrl(lat, lng)); const w = parseWind(await r.json()); if (alive && w) setWind(w); } catch { /* keep the last wind */ } };
    void load();
    const t = setInterval(load, WIND_MS);
    return () => { alive = false; clearInterval(t); };
  }, [area]);

  const hotspots = useMemo(() => buildHotspots(obs), [obs]);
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
    status, spots, wind,
    selected: spots.find((s) => s.id === selectedId) ?? null, guided,
    select: setSelectedId,
    guide: (id) => { arrived.current = null; setGuideId(id); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNearby() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useNearby outside NearbyProvider');
  return v;
}
