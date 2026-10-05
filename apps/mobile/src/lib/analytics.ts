/**
 * Privacy-first visitor counting for the website, for research. No cookies, no accounts, no personal data:
 * GoatCounter (free, open source) counts page views and unique visitors from a daily-rotating hash of coarse request data.
 * Off unless EXPO_PUBLIC_GOATCOUNTER is set to your GoatCounter site code, and off for visitors who send Do Not Track.
 */
export type EventName = 'play-start' | 'adventure-start' | 'first-log' | 'notebook-log' | 'hotspot-guide' | 'backup-download' | 'backup-restore';

const CODE = (process.env.EXPO_PUBLIC_GOATCOUNTER ?? '').trim();
/** Site codes are letters, digits and dashes only. Anything else is ignored rather than put into a script URL. */
export const validCode = (c: string) => /^[a-z0-9][a-z0-9-]{1,30}$/.test(c);
export const analyticsOn = () => typeof window !== 'undefined' && validCode(CODE) && !dnt();
export const dnt = () => typeof navigator !== 'undefined' && (navigator.doNotTrack === '1' || (window as { doNotTrack?: string }).doNotTrack === '1');

type GC = { count: (o: { path: string; title?: string; event?: boolean }) => void };
const gc = () => (typeof window === 'undefined' ? undefined : (window as { goatcounter?: GC }).goatcounter);

let loaded = false;
export function startAnalytics() {
  if (loaded || !analyticsOn() || typeof document === 'undefined') return;
  loaded = true;
  (window as { goatcounter?: object }).goatcounter = { no_onload: true };
  const s = document.createElement('script');
  s.async = true; s.src = 'https://gc.zgo.at/count.js';
  s.dataset.goatcounter = `https://${CODE}.goatcounter.com/count`;
  document.head.appendChild(s);
}

export function trackPage(path: string, title?: string) {
  if (!analyticsOn()) return;
  startAnalytics();
  const send = (n = 0) => { const g = gc(); if (g?.count) g.count({ path, title }); else if (n < 20) setTimeout(() => send(n + 1), 250); };
  send();
}

const sent = new Set<string>();
/** Counts a milestone once per page load, e.g. "first-log". Names only: never any user content. */
export function trackEvent(name: EventName) {
  if (!analyticsOn() || sent.has(name)) return;
  sent.add(name);
  startAnalytics();
  const send = (n = 0) => { const g = gc(); if (g?.count) g.count({ path: `event/${name}`, title: name, event: true }); else if (n < 20) setTimeout(() => send(n + 1), 250); };
  send();
}

/** Public total from GoatCounter (needs "allow visitor counts" switched on in its settings); null when unavailable. */
export async function fetchVisitorCount(): Promise<string | null> {
  if (!validCode(CODE)) return null;
  try {
    const r = await fetch(`https://${CODE}.goatcounter.com/counter/TOTAL.json`);
    if (!r.ok) return null;
    const j = (await r.json()) as { count?: string };
    return typeof j.count === 'string' && /^[\d,. ]+$/.test(j.count) ? j.count : null;
  } catch { return null; }
}
