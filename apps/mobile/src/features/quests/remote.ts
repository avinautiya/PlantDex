import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

/**
 * Where curated quest events come from. Point EXPO_PUBLIC_QUESTS_URL at any static JSON host
 * (GitHub Pages, S3, Supabase storage...). Edit the JSON and every phone picks it up: no app release.
 * On web the dev server serves public/quests/events.json.
 */
export const QUEST_FEED_URL: string | undefined = process.env.EXPO_PUBLIC_QUESTS_URL ?? (Platform.OS === 'web' ? '/quests/events.json' : undefined);

export type FeedStatus = 'off' | 'loading' | 'ok' | 'error';
export type FeedState = { json: unknown; status: FeedStatus; at: number };

/** Fetches the feed on mount, every `everyMs`, and whenever the app returns to the foreground. Keeps the last good copy on errors. */
export function useQuestFeed(url: string | undefined = QUEST_FEED_URL, everyMs = 10 * 60_000): FeedState {
  const [state, setState] = useState<FeedState>({ json: null, status: url ? 'loading' : 'off', at: 0 });
  useEffect(() => {
    if (!url) return;
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (alive) setState({ json, status: 'ok', at: Date.now() });
      } catch {
        if (alive) setState((s) => ({ ...s, status: 'error' }));
      }
    };
    void load();
    const timer = setInterval(load, everyMs);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') void load(); });
    return () => { alive = false; clearInterval(timer); sub.remove(); };
  }, [url, everyMs]);
  return state;
}
