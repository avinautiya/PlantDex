import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SPECIES, type Species } from '../dex/species';
import { ringCells, gridCells } from '../map/hexGrid';
import { evaluate, parseFeed } from '../quests/engine';
import { generateAll } from '../quests/generate';
import { useQuestFeed, type FeedStatus } from '../quests/remote';
import type { QuestDef, QuestProgress, Target } from '../quests/types';
import { cellTag, describeOutcome } from './messages';
import { RIVALS, rivalMove, rivalName, seedTerritory } from './rivals';
import { sightingPoints } from './scoring';
import { ME, addInfluence, buildLeaderboard, cellView, holdings, outcomeOf, type Outcome, type Row, type Territory } from './territory';
import type { Bonus, Sighting } from './types';

export type Toast = { id: number; text: string; tone: 'good' | 'warn' | 'info' };
export type FeedItem = { id: number; at: number; text: string; simulated: boolean };
export type QuestView = QuestDef & QuestProgress & { claimed: boolean; targetCell: string | null };
export type LogResult = { species: Species; points: number; isNew: boolean; cellId: string; outcome: Outcome; text: string };
export type DexEntry = { count: number; firstAt: string };

type State = {
  sightings: Sighting[];
  bonuses: Bonus[];
  claimed: string[];
  territory: Territory;
  rivalScores: Record<string, number>;
  selectedId: string | null;
  feed: FeedItem[];
  toast: Toast | null;
  seq: number;
};

type Game = {
  originId: string;
  selectedCellId: string;
  selectCell: (id: string) => void;
  entries: Record<string, DexEntry>;
  loggedCount: number;
  total: number;
  logSighting: (speciesId: string, cellId?: string) => LogResult;
  simulateScan: () => LogResult;
  territory: Territory;
  held: Record<string, number>;
  myScore: number;
  leaderboard: Row[];
  quests: QuestView[];
  questCells: ReadonlySet<string>;
  claimQuest: (id: string) => void;
  feed: FeedItem[];
  toast: Toast | null;
  dismissToast: () => void;
  feedStatus: FeedStatus;
  eventCount: number;
  now: number;
};

const WEEK = 7 * 86_400_000;
const HOUR = 3_600_000;
const BY_ID: Record<string, Species> = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
const KNOWN = new Set(SPECIES.map((s) => s.id));
const SEED_LOG: [string, number][] = [['liveoak', 70], ['dandelion', 50], ['bermuda', 49], ['crapemyrtle', 30], ['firewheel', 8]];

const Ctx = createContext<Game | null>(null);

function initial(originId: string): State {
  const t0 = Date.now();
  const sightings: Sighting[] = SEED_LOG.map(([id, hoursAgo]) => ({ speciesId: id, cellId: originId, at: t0 - hoursAgo * HOUR, points: sightingPoints(BY_ID[id], true), first: true, newCell: false }));
  return { sightings, bonuses: [], claimed: [], territory: seedTerritory(gridCells(originId)), rivalScores: Object.fromEntries(RIVALS.map((r) => [r.id, r.weekly])), selectedId: null, feed: [], toast: null, seq: 1 };
}

export function GameProvider({ originId, children }: { originId: string; children: ReactNode }) {
  const [state, setState] = useState<State>(() => initial(originId));
  const ref = useRef(state);
  const commit = useCallback((next: State) => { ref.current = next; setState(next); }, []);
  const cells = useMemo(() => gridCells(originId), [originId]);
  const cellsRef = useRef({ originId, cells });
  const [now, setNow] = useState(() => Date.now());
  const feedState = useQuestFeed();

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);

  // Walking into a new cell re-centres the grid; keep existing territory and seed any cells not seen before.
  useEffect(() => {
    cellsRef.current = { originId, cells };
    const seeded = seedTerritory(cells);
    commit({ ...ref.current, territory: { ...seeded, ...ref.current.territory } });
  }, [originId, cells, commit]);

  const effectiveSelected = (s: State) => (s.selectedId && cellsRef.current.cells.some((c) => c.id === s.selectedId) ? s.selectedId : cellsRef.current.originId);
  const push = (s: State, text: string, simulated: boolean, tone: Toast['tone'] | null): State => ({
    ...s, seq: s.seq + 1, feed: [{ id: s.seq, at: Date.now(), text, simulated }, ...s.feed].slice(0, 30), toast: tone ? { id: s.seq, text, tone } : s.toast,
  });

  const logSighting = useCallback((speciesId: string, cellArg?: string): LogResult => {
    const s = ref.current;
    const species = BY_ID[speciesId];
    const cellId = cellArg ?? effectiveSelected(s);
    const first = !s.sightings.some((x) => x.speciesId === speciesId);
    const points = sightingPoints(species, first);
    const before = cellView(s.territory[cellId]);
    const territory = addInfluence(s.territory, cellId, ME, points);
    const outcome = outcomeOf(before, cellView(territory[cellId]));
    const { text, tone } = describeOutcome(outcome, cellId, points);
    const sighting: Sighting = { speciesId, cellId, at: Date.now(), points, first, newCell: before.mine === 0 };
    commit(push({ ...s, sightings: [...s.sightings, sighting], territory }, `${species.common}: ${text}`, false, tone));
    return { species, points, isNew: first, cellId, outcome, text };
  }, [commit]);

  const simulateScan = useCallback((): LogResult => {
    const unlogged = SPECIES.filter((sp) => !ref.current.sightings.some((x) => x.speciesId === sp.id));
    const pool = unlogged.length > 0 && Math.random() < 0.8 ? unlogged : SPECIES;
    return logSighting(pool[Math.floor(Math.random() * pool.length)].id);
  }, [logSighting]);

  // Simulated rivals keep playing while the app is open (stand-in for other players until there is a backend).
  useEffect(() => {
    const timer = setInterval(() => {
      const s = ref.current;
      const m = rivalMove(cellsRef.current.cells, Math.random);
      const before = cellView(s.territory[m.cellId]);
      const territory = addInfluence(s.territory, m.cellId, m.rival, m.pts);
      const after = cellView(territory[m.cellId]);
      const next: State = { ...s, territory, rivalScores: { ...s.rivalScores, [m.rival]: (s.rivalScores[m.rival] ?? 0) + m.pts } };
      const name = rivalName(m.rival), tag = cellTag(m.cellId);
      if (before.holder === ME && after.holder !== ME) commit(push(next, `${name} took your cell ${tag}!`, true, 'warn'));
      else if (after.state === 'contested' && before.state !== 'contested') commit(push(next, `${name} is challenging your cell ${tag}`, true, 'warn'));
      else if (before.mine > 0) commit(push(next, `${name} is pushing on cell ${tag}`, true, null));
      else commit(next);
    }, 18_000);
    return () => clearInterval(timer);
  }, [commit]);

  const entries = useMemo(() => {
    const out: Record<string, DexEntry> = {};
    [...state.sightings].sort((a, b) => a.at - b.at).forEach((x) => {
      const cur = out[x.speciesId];
      out[x.speciesId] = cur ? { ...cur, count: cur.count + 1 } : { count: 1, firstAt: new Date(x.at).toISOString().slice(0, 10) };
    });
    return out;
  }, [state.sightings]);

  const held = useMemo(() => holdings(state.territory), [state.territory]);
  const myScore = useMemo(() => state.sightings.filter((x) => x.at > now - WEEK).reduce((a, x) => a + x.points, 0) + state.bonuses.filter((b) => b.at > now - WEEK).reduce((a, b) => a + b.points, 0), [state.sightings, state.bonuses, now]);
  const leaderboard = useMemo(() => buildLeaderboard(myScore, RIVALS.map((r) => ({ id: r.id, name: r.name, score: state.rivalScores[r.id] ?? r.weekly })), held), [myScore, state.rivalScores, held]);

  const resolveCell = useCallback((t: Target) => { const ids = ringCells(cells, t.ring); return ids.length ? ids[t.slot % ids.length] : null; }, [cells]);
  const parsed = useMemo(() => parseFeed(feedState.json, KNOWN, now), [feedState.json, now]);
  const quests = useMemo<QuestView[]>(() => {
    const ctx = { sightings: state.sightings, species: (id: string) => BY_ID[id], month: new Date(now).getMonth() + 1, resolveCell, cellsHeld: held[ME] ?? 0 };
    return [...generateAll(new Date(now), SPECIES), ...parsed.events].map((q) => ({
      ...q, ...evaluate(q, ctx), claimed: state.claimed.includes(q.id), targetCell: q.rule.type === 'log_in_target' ? resolveCell(q.rule.target) : null,
    }));
  }, [state.sightings, state.claimed, now, resolveCell, held, parsed.events]);
  const questCells = useMemo(() => new Set(quests.filter((q) => q.targetCell && !q.done).map((q) => q.targetCell as string)), [quests]);

  const claimQuest = useCallback((id: string) => {
    const s = ref.current;
    const q = quests.find((x) => x.id === id);
    if (!q || !q.done || s.claimed.includes(id)) return;
    const bonus: Bonus = { at: Date.now(), points: q.reward, label: q.title };
    commit(push({ ...s, claimed: [...s.claimed, id], bonuses: [...s.bonuses, bonus] }, `Quest complete: ${q.title} (+${q.reward})`, false, 'good'));
  }, [quests, commit]);

  const selectedCellId = state.selectedId && cells.some((c) => c.id === state.selectedId) ? state.selectedId : originId;
  const value: Game = {
    originId, selectedCellId, selectCell: (id) => commit({ ...ref.current, selectedId: id }),
    entries, loggedCount: Object.keys(entries).length, total: SPECIES.length, logSighting, simulateScan,
    territory: state.territory, held, myScore, leaderboard, quests, questCells, claimQuest,
    feed: state.feed, toast: state.toast, dismissToast: () => commit({ ...ref.current, toast: null }),
    feedStatus: feedState.status, eventCount: parsed.events.length, now,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useGame() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
