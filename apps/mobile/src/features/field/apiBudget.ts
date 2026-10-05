import { loadText, saveText } from '../../lib/storage';

/**
 * Keeps PlantDex a polite API citizen. iNaturalist asks for well under 60 requests a minute and 10,000 a day
 * across all users of an app; a single player needs a handful. Hard caps per device:
 */
export const LIMITS = { inat: 40, wind: 60 } as const;
export type Kind = keyof typeof LIMITS;
type Ledger = { day: string; used: Record<Kind, number> };
const KEY = 'plantdex.api.ledger';
const today = () => new Date().toISOString().slice(0, 10);

/** Pure: may another call of this kind happen today? Returns the updated ledger when it may. */
export function spend(ledger: Ledger | null, kind: Kind, day: string): Ledger | null {
  const l: Ledger = ledger && ledger.day === day ? ledger : { day, used: { inat: 0, wind: 0 } };
  if ((l.used[kind] ?? 0) >= LIMITS[kind]) return null;
  return { day, used: { ...l.used, [kind]: (l.used[kind] ?? 0) + 1 } };
}

let memo: Ledger | null = null;
let chain: Promise<unknown> = Promise.resolve();
/** Reserve one call; false means the daily cap is reached and the caller should use cached data. Serialised so parallel callers cannot overspend. */
export function reserve(kind: Kind): Promise<boolean> {
  const run = chain.then(async () => {
    if (!memo) { try { const t = await loadText(KEY); memo = t ? (JSON.parse(t) as Ledger) : null; } catch { memo = null; } }
    const next = spend(memo, kind, today());
    if (!next) return false;
    memo = next;
    void saveText(KEY, JSON.stringify(next));
    return true;
  });
  chain = run.catch(() => undefined);
  return run;
}

/** Fetch JSON only when the budget allows; null when over budget or offline. */
export async function budgetedJson(kind: Kind, url: string): Promise<unknown | null> {
  if (!(await reserve(kind))) return null;
  try { const r = await fetch(url, { headers: { Accept: 'application/json' } }); return r.ok ? await r.json() : null; } catch { return null; }
}
