import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SPECIES, type Species } from '../dex/species';
import { loadText, saveText } from '../../lib/storage';
import { SAVE_KEY, giveItem, grantSeed, newRpg, sanitizeRpg } from '../rpg/state';
import type { RpgState } from '../rpg/types';
import { ringCells, gridCells } from '../map/hexGrid';
import { evaluate, parseFeed } from '../quests/engine';
import { dayKey, generateAll } from '../quests/generate';
import { useQuestFeed, type FeedStatus } from '../quests/remote';
import type { QuestDef, QuestProgress, Target } from '../quests/types';
import { PROVISIONAL, checkLog, valueFactor } from './antiCheat';
import { computeBadges, streakDays, type Badge } from './badges';
import { toCsv } from './export';
import { cellTag, describeOutcome } from './messages';
import { RIVALS, rivalMove, rivalName, seedTerritory } from './rivals';
import { sightingPoints } from './scoring';
import { WALK_REWARD, WALK_REWARD_EVERY, fieldLevel } from './progress';
import { FIELD_SAVE_KEY, sanitizeField, type FieldSave, type NicheLog } from './fieldSave';
import { makeBackup, parseBackup } from '../../lib/backup';
import { trackEvent } from '../../lib/analytics';
import { chestState, levelLoot, type ChestSave, type Loot } from './rewards';
import { confirmChance, evidencePoints, type Evidence } from './evidence';
import { nichePoints, type Taxon } from '../field/taxa';
import { ME, addInfluence, buildLeaderboard, cellView, holdings, outcomeOf, type Outcome, type Row, type Territory } from './territory';
import type { Abundance, Bonus, Confidence, Sighting, Stage } from './types';
import { communityReview, judge, verifyQueue, type Judgement, type VerifyItem, type Vote } from './verify';

export type Toast = { id: number; text: string; tone: 'good' | 'warn' | 'info' };
export type FeedItem = { id: number; at: number; text: string; simulated: boolean };
export type QuestView = QuestDef & QuestProgress & { claimed: boolean; targetCell: string | null };
export type LogResult = { species: Species; points: number; isNew: boolean; cellId: string; outcome: Outcome; text: string; sighting: Sighting; duplicate: boolean };
export type LogOutcome = ({ ok: true } & LogResult) | { ok: false; message: string };
export type ObsInput = { speciesId: string; cellId?: string; confidence?: Confidence; stage?: Stage | null; cultivated?: boolean; abundance?: Abundance; note?: string; photoUri?: string | null; evidence?: Evidence };
export type VerifyView = VerifyItem & { answer?: { vote: Vote; correct: boolean | null } };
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
  votes: Record<string, { vote: Vote; correct: boolean | null }>;
  privacy: boolean;
  rivalLogs: number;
  /** Metres walked today (local day) and how many walk rewards were paid. */
  walk: { day: string; meters: number; paid: number };
  notebook: NicheLog[];
  chest: ChestSave;
  levelClaims: number[];
};

export type NicheInput = { taxon: Taxon | null; description: string; photoUri: string | null };
export type NicheOutcome = { ok: true; entry: NicheLog; repeat: boolean } | { ok: false; message: string };

type Game = {
  originId: string;
  selectedCellId: string;
  selectCell: (id: string) => void;
  entries: Record<string, DexEntry>;
  loggedCount: number;
  total: number;
  logSighting: (speciesId: string, cellId?: string) => LogOutcome;
  submitObservation: (input: ObsInput) => LogOutcome;
  simulateScan: () => LogOutcome;
  /** True when logging is locked to the player's real GPS cell. */
  liveLocation: boolean;
  /** Adventure (offline RPG) state. */
  rpg: RpgState;
  setRpg: (update: (s: RpgState) => RpgState) => void;
  sketched: ReadonlySet<string>;
  journal: Sighting[];
  resolveDispute: (id: string, accept: boolean) => void;
  verifyItems: VerifyView[];
  castVote: (itemId: string, vote: Vote) => { judgement: Judgement; item: VerifyItem } | null;
  verifiedCount: number;
  accuracy: number | null;
  streak: number;
  badges: Badge[];
  privacy: boolean;
  setPrivacy: (on: boolean) => void;
  exportCsv: () => string;
  community: { total: number; goal: number };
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
  /** All-time XP: every log (weighted by verification), quest, review and walk bonus. */
  lifetimeXp: number;
  walkedToday: number;
  /** Add plausible walking metres (already filtered for speed). Pays only on live GPS. */
  addWalk: (meters: number) => void;
  /** Pays a one-off bonus (keyed, so it can never be farmed) and shows a toast. */
  rewardOnce: (key: string, points: number, label: string) => boolean;
  /** Shows a toast without points. */
  notify: (text: string, tone?: Toast['tone']) => void;
  /** Plants outside the catalogue (Field Notebook). */
  notebook: NicheLog[];
  logNiche: (input: NicheInput) => NicheOutcome;
  /** Today's chest on the 7-day track. */
  chest: { claimed: boolean; ready: boolean; day: number; loot: Loot };
  openChest: () => Loot | null;
  /** Rewards for every field level reached, claimed or not. */
  levelRewards: { level: number; loot: Loot; claimed: boolean }[];
  claimLevel: (level: number) => Loot | null;
  /** Progress transfer without an account: one text file with both saves. */
  exportBackup: () => string;
  importBackup: (text: string) => { ok: boolean; message: string };
};

const WEEK = 7 * 86_400_000;
const HOUR = 3_600_000;
const BY_ID: Record<string, Species> = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
const KNOWN = new Set(SPECIES.map((s) => s.id));
const SEED_LOG: [string, number][] = [['liveoak', 70], ['dandelion', 50], ['bermuda', 49], ['crapemyrtle', 30], ['firewheel', 8]];

const Ctx = createContext<Game | null>(null);

function initial(originId: string): State {
  const t0 = Date.now();
  const sightings: Sighting[] = SEED_LOG.map(([id, hoursAgo], i) => ({ id: `seed-${i}`, status: 'confirmed' as const, speciesId: id, cellId: originId, at: t0 - hoursAgo * HOUR, points: sightingPoints(BY_ID[id], true), first: true, newCell: false }));
  return { sightings, bonuses: [], claimed: [], territory: seedTerritory(gridCells(originId)), rivalScores: Object.fromEntries(RIVALS.map((r) => [r.id, r.weekly])), selectedId: null, feed: [], toast: null, seq: 1, votes: {}, privacy: true, rivalLogs: 0, walk: { day: '', meters: 0, paid: 0 }, notebook: [], chest: { last: null, day: 1 }, levelClaims: [] };
}

export function GameProvider({ originId, liveLocation, children }: { originId: string; liveLocation: boolean; children: ReactNode }) {
  const [state, setState] = useState<State>(() => initial(originId));
  const ref = useRef(state);
  const commit = useCallback((next: State) => { ref.current = next; setState(next); }, []);
  const cells = useMemo(() => gridCells(originId), [originId]);
  const cellsRef = useRef({ originId, cells });
  const [now, setNow] = useState(() => Date.now());
  const feedState = useQuestFeed();
  const [rpg, setRpgRaw] = useState<RpgState>(() => newRpg());
  const rpgRef = useRef(rpg);
  const [rpgReady, setRpgReady] = useState(false);
  const setRpgState = useCallback((update: (s: RpgState) => RpgState) => { rpgRef.current = update(rpgRef.current); setRpgRaw(rpgRef.current); }, []);

  const sketched = useMemo<ReadonlySet<string>>(() => new Set(rpg.seen), [rpg.seen]);
  const adventureLog = useMemo(() => rpg.wins.map((w) => ({ at: w.at, stars: 1 })), [rpg.wins]);

  // Offline save: load once, then save (debounced) whenever the adventure changes.
  useEffect(() => {
    let alive = true;
    void loadText(SAVE_KEY).then((txt) => {
      if (!alive) return;
      if (txt) { try { const saved = sanitizeRpg(JSON.parse(txt)); if (saved) setRpgState(() => saved); } catch { /* ignore bad save */ } }
      setRpgReady(true);
    });
    return () => { alive = false; };
  }, [setRpgState]);
  useEffect(() => {
    if (!rpgReady || !rpg.started) return;
    const t = setTimeout(() => { void saveText(SAVE_KEY, JSON.stringify(rpg)); }, 500);
    return () => clearTimeout(t);
  }, [rpg, rpgReady]);

  // Field save: sightings, quests, territory, reviews and walking survive restarts.
  const [fieldReady, setFieldReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void loadText(FIELD_SAVE_KEY).then((txt) => {
      if (!alive) return;
      if (txt) {
        try {
          const saved = sanitizeField(JSON.parse(txt), KNOWN);
          if (saved) { const s = ref.current; commit({ ...s, ...saved, territory: { ...s.territory, ...saved.territory }, rivalScores: { ...s.rivalScores, ...saved.rivalScores } }); }
        } catch { /* ignore a bad save */ }
      }
      setFieldReady(true);
    });
    return () => { alive = false; };
  }, [commit]);
  useEffect(() => {
    if (!fieldReady) return;
    const t = setTimeout(() => {
      const s = ref.current;
      const save: FieldSave = { v: 1, sightings: s.sightings, bonuses: s.bonuses, claimed: s.claimed, territory: s.territory, rivalScores: s.rivalScores, votes: s.votes, privacy: s.privacy, rivalLogs: s.rivalLogs, walk: s.walk, notebook: s.notebook, chest: s.chest, levelClaims: s.levelClaims };
      void saveText(FIELD_SAVE_KEY, JSON.stringify(save));
    }, 800);
    return () => clearTimeout(t);
  }, [state.sightings, state.bonuses, state.claimed, state.territory, state.rivalScores, state.votes, state.privacy, state.walk, state.notebook, state.chest, state.levelClaims, fieldReady]);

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

  const reviewLater = useCallback((id: string) => {
    setTimeout(() => {
      const s = ref.current;
      const o = s.sightings.find((x) => x.id === id);
      if (!o || (o.status !== 'pending' && o.status !== 'needs_id')) return;
      const sp = BY_ID[o.speciesId];
      // evidence decides how likely reviewers are to agree: a fresh photo of a plant recorded nearby is easy to confirm
      const agree = Math.random() < confirmChance(o.evidence ?? 45, o.confidence ?? 'sure');
      const review = communityReview(o.speciesId, o.confidence ?? 'sure', SPECIES, agree ? 0 : 1, Math.random());
      if (review.kind === 'confirmed') {
        const bonus: Bonus = { at: Date.now(), points: 10, label: `Community confirmed ${sp.common}` };
        const rest = o.points - Math.round(o.points * PROVISIONAL);
        commit(push({ ...s, territory: rest > 0 ? addInfluence(s.territory, o.cellId, ME, rest) : s.territory, sightings: s.sightings.map((x) => (x.id === id ? { ...x, status: 'confirmed' as const } : x)), bonuses: [...s.bonuses, bonus] }, `Community confirmed your ${sp.common} (+10)`, true, 'good'));
      } else {
        const pick = BY_ID[review.suggestedId];
        commit(push({ ...s, sightings: s.sightings.map((x) => (x.id === id ? { ...x, status: 'disputed' as const, suggestedId: pick.id } : x)) }, `Reviewers suggest ${pick.common} for your ${sp.common}`, true, 'warn'));
      }
    }, 20_000 + Math.random() * 20_000);
  }, [commit]);

  const submitObservation = useCallback((input: ObsInput): LogOutcome => {
    const s = ref.current;
    const species = BY_ID[input.speciesId];
    // With live GPS, logs only ever land in the player's real cell. Without it (web, permission denied) the demo may pick a cell.
    const cellId = liveLocation ? cellsRef.current.originId : input.cellId ?? effectiveSelected(s);
    const t = Date.now();
    const check = checkLog(s.sightings, input.speciesId, cellId, t);
    if (!check.allowed) {
      const message = check.reason === 'too_fast' ? `Slow down. Wait ${Math.ceil(check.waitMs / 1000)}s.` : `Hourly limit reached. Try in ${Math.ceil(check.waitMs / 60_000)} min.`;
      commit(push(s, message, false, 'warn'));
      return { ok: false, message };
    }
    const first = !s.sightings.some((x) => x.speciesId === input.speciesId);
    const base = check.duplicate ? 0 : sightingPoints(species, first, { photo: !!input.photoUri, cultivated: input.cultivated });
    const ev = input.evidence;
    const points = ev ? evidencePoints(base, ev) : base;
    const strong = !!ev && ev.tier === 'strong' && !check.duplicate;
    const held = strong ? points : Math.round(points * PROVISIONAL); // strong evidence counts in full at once; otherwise half until reviewers confirm
    const before = cellView(s.territory[cellId]);
    const territory = held > 0 ? addInfluence(s.territory, cellId, ME, held) : s.territory;
    const outcome = outcomeOf(before, cellView(territory[cellId]));
    const described = describeOutcome(outcome, cellId, held);
    const text = check.duplicate ? 'Already logged here today. No points.' : described.text;
    const confidence = input.confidence ?? 'sure';
    const sighting: Sighting = {
      id: `o-${t.toString(36)}-${s.seq}`, speciesId: input.speciesId, cellId, at: t, points, first: first && !check.duplicate, newCell: before.mine === 0 && !check.duplicate,
      confidence, stage: input.stage ?? null, cultivated: !!input.cultivated, abundance: input.abundance ?? 'one', note: input.note?.trim() || undefined, photoUri: input.photoUri ?? null,
      status: strong ? 'confirmed' : confidence === 'unsure' || ev?.tier === 'weak' ? 'needs_id' : 'pending', evidence: ev?.score,
    };
    if (!check.duplicate) { setRpgState((r) => (r.started ? grantSeed(r) : r)); trackEvent('first-log'); }
    commit(push({ ...s, sightings: [...s.sightings, sighting], territory }, `${species.common}: ${strong ? 'strong evidence, confirmed! ' : ''}${text}${check.duplicate ? '' : ' +1 seed pack'}`, false, check.duplicate ? 'info' : described.tone));
    if (!strong) reviewLater(sighting.id);
    return { ok: true, species, points, isNew: sighting.first, cellId, outcome, text, sighting, duplicate: check.duplicate };
  }, [commit, reviewLater, liveLocation, setRpgState]);

  /** Quick log used by the dex demo buttons. */
  const logSighting = useCallback((speciesId: string, cellId?: string) => submitObservation({ speciesId, cellId }), [submitObservation]);

  const resolveDispute = useCallback((id: string, accept: boolean) => {
    const s = ref.current;
    const o = s.sightings.find((x) => x.id === id);
    if (!o || o.status !== 'disputed' || !o.suggestedId) return;
    const rest = accept ? o.points - Math.round(o.points * PROVISIONAL) : 0;
    const next = s.sightings.map((x) => (x.id === id ? (accept ? { ...x, speciesId: o.suggestedId as string, status: 'confirmed' as const, suggestedId: undefined } : { ...x, status: 'needs_id' as const, suggestedId: undefined }) : x));
    commit(push({ ...s, territory: rest > 0 ? addInfluence(s.territory, o.cellId, ME, rest) : s.territory, sightings: next }, accept ? `Updated to ${BY_ID[o.suggestedId].common}` : 'Kept your ID; flagged for an expert', false, 'info'));
  }, [commit]);

  const simulateScan = useCallback((): LogOutcome => {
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
      const next: State = { ...s, rivalLogs: s.rivalLogs + 1, territory, rivalScores: { ...s.rivalScores, [m.rival]: (s.rivalScores[m.rival] ?? 0) + m.pts } };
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
  const myScore = useMemo(() => Math.round(state.sightings.filter((x) => x.at > now - WEEK).reduce((a, x) => a + x.points * valueFactor(x.status), 0) + state.bonuses.filter((b) => b.at > now - WEEK).reduce((a, b) => a + b.points, 0)), [state.sightings, state.bonuses, now]);
  const leaderboard = useMemo(() => buildLeaderboard(myScore, RIVALS.map((r) => ({ id: r.id, name: r.name, score: state.rivalScores[r.id] ?? r.weekly })), held), [myScore, state.rivalScores, held]);

  const resolveCell = useCallback((t: Target) => { const ids = ringCells(cells, t.ring); return ids.length ? ids[t.slot % ids.length] : null; }, [cells]);
  const parsed = useMemo(() => parseFeed(feedState.json, KNOWN, now), [feedState.json, now]);
  const quests = useMemo<QuestView[]>(() => {
    const ctx = { sightings: state.sightings, species: (id: string) => BY_ID[id], month: new Date(now).getMonth() + 1, resolveCell, cellsHeld: held[ME] ?? 0, adventureLog };
    return [...generateAll(new Date(now), SPECIES), ...parsed.events].map((q) => ({
      ...q, ...evaluate(q, ctx), claimed: state.claimed.includes(q.id), targetCell: q.rule.type === 'log_in_target' ? resolveCell(q.rule.target) : null,
    }));
  }, [state.sightings, state.claimed, adventureLog, now, resolveCell, held, parsed.events]);
  const questCells = useMemo(() => new Set(quests.filter((q) => q.targetCell && !q.done).map((q) => q.targetCell as string)), [quests]);

  const journal = useMemo(() => [...state.sightings].sort((a, b) => b.at - a.at), [state.sightings]);
  const verifyItems = useMemo<VerifyView[]>(() => verifyQueue(dayKey(new Date(now)), SPECIES).map((it) => ({ ...it, answer: state.votes[it.id] })), [now, state.votes]);
  const castVote = useCallback((itemId: string, vote: Vote) => {
    const s = ref.current;
    const item = verifyQueue(dayKey(new Date()), SPECIES).find((x) => x.id === itemId);
    if (!item || s.votes[itemId]) return null;
    const judgement = judge(item, vote);
    const bonus: Bonus = { at: Date.now(), points: judgement.points, label: 'Reviewed a community ID' };
    commit({ ...s, votes: { ...s.votes, [itemId]: { vote, correct: judgement.correct } }, bonuses: [...s.bonuses, bonus] });
    return { judgement, item };
  }, [commit]);
  const voteList = Object.values(state.votes);
  const decided = voteList.filter((v) => v.correct !== null);
  const accuracy = decided.length ? Math.round((100 * decided.filter((v) => v.correct).length) / decided.length) : null;
  const streak = useMemo(() => streakDays(state.sightings, now), [state.sightings, now]);
  const badges = useMemo(() => computeBadges(state.sightings, (id) => BY_ID[id], { verified: voteList.length, streak, held: held[ME] ?? 0 }), [state.sightings, voteList.length, streak, held]);
  const exportCsv = useCallback(() => toCsv([...ref.current.sightings].sort((a, b) => a.at - b.at), (id) => BY_ID[id], ref.current.privacy), []);

  const claimQuest = useCallback((id: string) => {
    const s = ref.current;
    const q = quests.find((x) => x.id === id);
    if (!q || !q.done || s.claimed.includes(id)) return;
    const bonus: Bonus = { at: Date.now(), points: q.reward, label: q.title };
    commit(push({ ...s, claimed: [...s.claimed, id], bonuses: [...s.bonuses, bonus] }, `Quest complete: ${q.title} (+${q.reward})`, false, 'good'));
  }, [quests, commit]);

  const lifetimeXp = useMemo(() => Math.round(state.sightings.reduce((a, x) => a + x.points * valueFactor(x.status), 0) + state.bonuses.reduce((a, b) => a + b.points, 0)), [state.sightings, state.bonuses]);
  const addWalk = useCallback((meters: number) => {
    const s = ref.current, day = dayKey(new Date());
    const w = s.walk.day === day ? s.walk : { day, meters: 0, paid: 0 };
    const total = w.meters + meters, due = liveLocation ? Math.floor(total / WALK_REWARD_EVERY) : 0;
    if (due > w.paid) {
      const bonus: Bonus = { at: Date.now(), points: WALK_REWARD * (due - w.paid), label: 'Walked' };
      commit(push({ ...s, walk: { day, meters: total, paid: due }, bonuses: [...s.bonuses, bonus] }, `Walked ${((due * WALK_REWARD_EVERY) / 1000).toFixed(1)} km today (+${bonus.points})`, false, 'good'));
    } else commit({ ...s, walk: { day, meters: total, paid: w.paid } });
  }, [commit, liveLocation]);
  const rewardOnce = useCallback((key: string, points: number, label: string) => {
    const s = ref.current;
    if (s.claimed.includes(key)) return false;
    commit(push({ ...s, claimed: [...s.claimed, key], bonuses: [...s.bonuses, { at: Date.now(), points, label }] }, `${label} (+${points})`, false, 'good'));
    return true;
  }, [commit]);
  const notify = useCallback((text: string, tone: Toast['tone'] = 'info') => { commit(push(ref.current, text, false, tone)); }, [commit]);
  // ---------------------------------------------------------------- Field Notebook (plants outside the catalogue)
  const logNiche = useCallback((input: NicheInput): NicheOutcome => {
    const s = ref.current, now = Date.now(), today = dayKey(new Date(now));
    const desc = input.description.trim();
    if (!input.taxon && desc.length < 8) return { ok: false, message: 'Describe it in a few words so others can help.' };
    const todays = s.notebook.filter((n) => dayKey(new Date(n.at)) === today);
    if (todays.length >= 12) return { ok: false, message: 'Notebook is full for today. Come back tomorrow.' };
    if (s.notebook[0] && now - s.notebook[0].at < 15_000) return { ok: false, message: 'Slow down: one plant at a time.' };
    const cellId = liveLocation ? originId : (s.selectedId ?? originId);
    const repeat = !!input.taxon && todays.some((n) => n.taxonId === input.taxon?.id && n.cellId === cellId);
    const points = repeat ? 2 : nichePoints(input.taxon, !!input.photoUri);
    const entry: NicheLog = {
      id: `n${now}`, taxonId: input.taxon?.id ?? null, name: input.taxon?.common ?? 'Mystery plant', sci: input.taxon?.sci ?? '', rank: input.taxon?.rank ?? 'unknown',
      at: now, cellId, note: desc.slice(0, 280), photoUri: input.photoUri, refPhoto: input.taxon?.photo ?? null, points, status: input.taxon ? 'pending' : 'needs_id',
    };
    trackEvent('notebook-log');
    commit(push({ ...s, notebook: [entry, ...s.notebook], bonuses: [...s.bonuses, { at: now, points, label: `Notebook: ${entry.name}` }], territory: addInfluence(s.territory, cellId, ME, points) },
      repeat ? `${entry.name} again (+${points})` : `Notebook: ${entry.name} (+${points})`, false, 'good'));
    return { ok: true, entry, repeat };
  }, [commit, liveLocation, originId]);

  // ---------------------------------------------------------------- rewards
  const today = dayKey(new Date(now));
  const activeToday = state.sightings.some((x) => dayKey(new Date(x.at)) === today && !x.id.startsWith('seed-')) || state.notebook.some((n) => dayKey(new Date(n.at)) === today)
    || state.bonuses.some((b) => dayKey(new Date(b.at)) === today && b.label !== 'Daily chest' && !b.label.startsWith('Level '));
  const chest = chestState(today, state.chest, activeToday);
  const grantLoot = useCallback((loot: Loot, label: string) => {
    if (loot.dew || loot.seeds || loot.nectar) setRpgState((r) => { let n = { ...r, dew: r.dew + loot.dew }; if (loot.seeds) n = giveItem(n, 'seed', loot.seeds); if (loot.nectar) n = giveItem(n, 'nectar', loot.nectar); return n; });
    return loot.xp ? [{ at: Date.now(), points: loot.xp, label }] : [];
  }, [setRpgState]);
  const openChest = useCallback(() => {
    const s = ref.current, t = dayKey(new Date());
    const st = chestState(t, s.chest, activeToday);
    if (!st.ready) return null;
    commit(push({ ...s, chest: { last: t, day: st.day }, bonuses: [...s.bonuses, ...grantLoot(st.loot, 'Daily chest')] }, `Day ${st.day} chest opened!`, false, 'good'));
    return st.loot;
  }, [commit, activeToday, grantLoot]);
  const level = fieldLevel(Math.round(state.sightings.reduce((a, x) => a + x.points * valueFactor(x.status), 0) + state.bonuses.reduce((a, b) => a + b.points, 0))).level;
  const levelRewards = Array.from({ length: Math.max(0, level - 1) }, (_, i) => i + 2).map((n) => ({ level: n, loot: levelLoot(n), claimed: state.levelClaims.includes(n) }));
  const claimLevel = useCallback((n: number) => {
    const s = ref.current;
    if (n > level || n < 2 || s.levelClaims.includes(n)) return null;
    const loot = levelLoot(n);
    commit(push({ ...s, levelClaims: [...s.levelClaims, n], bonuses: [...s.bonuses, ...grantLoot(loot, `Level ${n} reward`)] }, `Level ${n} reward claimed`, false, 'good'));
    return loot;
  }, [commit, level, grantLoot]);

  const exportBackup = useCallback((): string => {
    const s = ref.current;
    const field: FieldSave = { v: 1, sightings: s.sightings, bonuses: s.bonuses, claimed: s.claimed, territory: s.territory, rivalScores: s.rivalScores, votes: s.votes, privacy: s.privacy, rivalLogs: s.rivalLogs, walk: s.walk, notebook: s.notebook, chest: s.chest, levelClaims: s.levelClaims };
    trackEvent('backup-download');
    return makeBackup(field, rpgRef.current);
  }, []);
  const importBackup = useCallback((text: string) => {
    const parsed = parseBackup(text);
    if (!parsed.ok) return { ok: false, message: parsed.message };
    const field = sanitizeField(parsed.backup.field, KNOWN);
    if (!field) return { ok: false, message: 'The backup is from an unsupported version.' };
    const adventure = parsed.backup.rpg ? sanitizeRpg(parsed.backup.rpg) : null;
    const s = ref.current;
    commit(push({ ...s, ...field, selectedId: null, territory: { ...s.territory, ...field.territory }, rivalScores: { ...s.rivalScores, ...field.rivalScores } }, 'Progress restored', false, 'good'));
    if (adventure) setRpgState(() => adventure);
    trackEvent('backup-restore');
    return { ok: true, message: `Restored ${field.sightings.length} sightings${adventure ? ' and your Adventure' : ''}.` };
  }, [commit, setRpgState]);

  const walkedToday = state.walk.day === dayKey(new Date(now)) ? state.walk.meters : 0;

  const selectedCellId = state.selectedId && cells.some((c) => c.id === state.selectedId) ? state.selectedId : originId;
  const value: Game = {
    originId, selectedCellId, selectCell: (id) => commit({ ...ref.current, selectedId: id }),
    entries, loggedCount: Object.keys(entries).length, total: SPECIES.length, logSighting, submitObservation, simulateScan, liveLocation, rpg, setRpg: setRpgState, sketched, journal, resolveDispute,
    verifyItems, castVote, verifiedCount: voteList.length, accuracy, streak, badges, privacy: state.privacy, setPrivacy: (on) => commit({ ...ref.current, privacy: on }), exportCsv,
    community: { total: 612 + state.rivalLogs + state.sightings.length, goal: 1000 },
    territory: state.territory, held, myScore, leaderboard, quests, questCells, claimQuest,
    feed: state.feed, toast: state.toast, dismissToast: () => commit({ ...ref.current, toast: null }),
    feedStatus: feedState.status, eventCount: parsed.events.length, now, lifetimeXp, walkedToday, addWalk, rewardOnce, notify,
    notebook: state.notebook, logNiche, chest, openChest, levelRewards, claimLevel, exportBackup, importBackup,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useGame() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
