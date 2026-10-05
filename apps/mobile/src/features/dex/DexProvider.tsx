import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { SPECIES } from './species';

export type DexEntry = { count: number; firstAt: string };
type DexState = {
  entries: Record<string, DexEntry>;
  loggedCount: number;
  total: number;
  /** Log one sighting. Returns true when it is the first ever sighting of that species. */
  logSighting: (id: string) => boolean;
  /** Prototype stand-in for a real scan: logs a random species (prefers unlogged ones). */
  simulateScan: () => { id: string; isNew: boolean };
};

const today = () => new Date().toISOString().slice(0, 10);
/** Seed so the prototype opens with a believable mix of logged and unlogged plants. */
const SEED: Record<string, DexEntry> = {
  liveoak: { count: 4, firstAt: '2026-09-14' }, dandelion: { count: 2, firstAt: '2026-09-16' }, bermuda: { count: 1, firstAt: '2026-09-16' },
  crapemyrtle: { count: 3, firstAt: '2026-09-21' }, firewheel: { count: 1, firstAt: '2026-09-28' },
};

const Ctx = createContext<DexState | null>(null);

export function DexProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<Record<string, DexEntry>>(SEED);

  const logSighting = useCallback((id: string) => {
    let isNew = false;
    setEntries((prev) => {
      const cur = prev[id];
      isNew = !cur;
      return { ...prev, [id]: cur ? { ...cur, count: cur.count + 1 } : { count: 1, firstAt: today() } };
    });
    return isNew;
  }, []);

  const simulateScan = useCallback(() => {
    const unlogged = SPECIES.filter((s) => !entries[s.id]);
    const pool = unlogged.length > 0 && Math.random() < 0.8 ? unlogged : SPECIES;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return { id: pick.id, isNew: logSighting(pick.id) };
  }, [entries, logSighting]);

  const value = useMemo<DexState>(() => ({ entries, loggedCount: Object.keys(entries).length, total: SPECIES.length, logSighting, simulateScan }), [entries, logSighting, simulateScan]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDex() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useDex must be used inside DexProvider');
  return ctx;
}
