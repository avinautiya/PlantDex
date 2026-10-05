import type { Species } from '../dex/species';
import { ALL_NODES, EXPEDITIONS } from './data';
import type { AdvNode, AdvState, Choice, Question } from './types';

export const ENERGY_CAP = 5;
export const ENERGY_BONUS_CAP = 8;
export const ENERGY_EVERY_MS = 10 * 60_000;
/** Logging a real plant outdoors refills adventure energy. */
export const ENERGY_PER_REAL_LOG = 3;

export const newAdventure = (now: number): AdvState => ({ energy: ENERGY_CAP, energyAt: now, stars: {}, sketched: [], points: 0, log: [] });

/** +1 energy per 10 minutes up to the cap. Energy above the cap (from real logs) is kept and does not regenerate. */
export function regen(a: AdvState, now: number): AdvState {
  if (a.energy >= ENERGY_CAP) return { ...a, energyAt: now };
  const gained = Math.floor((now - a.energyAt) / ENERGY_EVERY_MS);
  if (gained <= 0) return a;
  const energy = Math.min(ENERGY_CAP, a.energy + gained);
  return { ...a, energy, energyAt: energy >= ENERGY_CAP ? now : a.energyAt + gained * ENERGY_EVERY_MS };
}
export const msToNextEnergy = (a: AdvState, now: number) => (a.energy >= ENERGY_CAP ? 0 : Math.max(0, ENERGY_EVERY_MS - (now - a.energyAt)));
export const grantEnergy = (a: AdvState, n: number): AdvState => ({ ...a, energy: Math.min(ENERGY_BONUS_CAP, a.energy + n) });

export function spendEnergy(a: AdvState, now: number): AdvState | null {
  const r = regen(a, now);
  if (r.energy < 1) return null;
  return { ...r, energy: r.energy - 1, energyAt: r.energy >= ENERGY_CAP ? now : r.energyAt };
}

/** Nodes unlock in order inside an expedition. */
export function unlocked(a: AdvState, nodeId: string): boolean {
  const exp = EXPEDITIONS.find((e) => e.nodes.some((n) => n.id === nodeId));
  if (!exp) return false;
  const i = exp.nodes.findIndex((n) => n.id === nodeId);
  return i === 0 || (a.stars[exp.nodes[i - 1].id] ?? 0) > 0;
}

export function starsFor(node: AdvNode, mistakes: number): number {
  if (mistakes > node.maxMistakes) return 0;
  return mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;
}

export type Finish = { state: AdvState; stars: number; points: number; newSketched: string[] };
/** Record a finished run. Points are only paid for improving the best star count. */
export function finishNode(a: AdvState, node: AdvNode, mistakes: number, now: number): Finish {
  const stars = starsFor(node, mistakes);
  if (stars === 0) return { state: a, stars, points: 0, newSketched: [] };
  const prev = a.stars[node.id] ?? 0;
  const points = stars > prev ? 10 * (stars - prev) + (prev === 0 ? 10 : 0) : 0;
  const newSketched = node.speciesIds.filter((id) => !a.sketched.includes(id));
  return {
    stars, points, newSketched,
    state: { ...a, stars: { ...a.stars, [node.id]: Math.max(prev, stars) }, sketched: [...a.sketched, ...newSketched], points: a.points + points, log: [...a.log, { nodeId: node.id, at: now, stars }] },
  };
}

// ---- questions -------------------------------------------------------------

function seedOf(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed: number) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffle<T>(list: T[], r: () => number): T[] { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function nameQ(sp: Species, all: Species[], r: () => number, source: 'look' | 'marks'): Question {
  const same = all.filter((s) => s.id !== sp.id && s.form === sp.form);
  const rest = all.filter((s) => s.id !== sp.id && s.form !== sp.form);
  const decoys = shuffle(same, r).concat(shuffle(rest, r)).slice(0, 3);
  const marks = shuffle(sp.marks, r).slice(0, 2).join('. ') + '.';
  return {
    kind: 'name', speciesId: sp.id, prompt: 'What is it?', clue: source === 'look' ? sp.look : marks, silhouette: true,
    choices: shuffle([sp, ...decoys], r).map((s) => ({ id: s.id, label: s.common })), answerId: sp.id, explain: `${sp.common}: ${sp.look}`,
  };
}

function mistakeQ(sp: Species, all: Species[], r: () => number, wrong: boolean): Question {
  const decoys = all.filter((s) => s.id !== sp.id && s.form === sp.form);
  const claimed = wrong && decoys.length ? decoys[Math.floor(r() * decoys.length)] : sp;
  const notes = shuffle(sp.marks, r).slice(0, 2).join('. ') + '.';
  const choices: Choice[] = [{ id: 'agree', label: 'AGREE' }, { id: 'disagree', label: 'DISAGREE' }];
  return {
    kind: 'mistake', speciesId: claimed.id, prompt: `Someone logged ${claimed.common}. Right?`, clue: notes, silhouette: false, choices,
    answerId: claimed.id === sp.id ? 'agree' : 'disagree',
    explain: claimed.id === sp.id ? `Yes, those notes fit ${sp.common}.` : `Those notes describe ${sp.common}, not ${claimed.common}.`,
  };
}

/** Deterministic per node + attempt, so a retry is a fresh shuffle but tests stay stable. */
export function buildQuestions(node: AdvNode, all: Species[], attempt: number): Question[] {
  const r = rng(seedOf(`${node.id}:${attempt}`));
  const sp = (id: string) => all.find((s) => s.id === id) as Species;
  const ids = node.speciesIds;
  switch (node.kind) {
    case 'encounter': return [nameQ(sp(ids[0]), all, r, 'look'), nameQ(sp(ids[0]), all, r, 'marks')];
    case 'survey': return [...ids.map((id, i) => nameQ(sp(id), all, r, i % 2 ? 'marks' : 'look')), mistakeQ(sp(ids[0]), all, r, r() < 0.5)];
    case 'trap': return [mistakeQ(sp(ids[0]), all, r, true), mistakeQ(sp(ids[1] ?? ids[0]), all, r, false), mistakeQ(sp(ids[0]), all, r, r() < 0.5)];
    case 'boss': return [...ids.map((id, i) => nameQ(sp(id), all, r, i % 2 ? 'look' : 'marks')), mistakeQ(sp(ids[ids.length - 1]), all, r, true)];
  }
}

export const totalStars = (a: AdvState) => ALL_NODES.reduce((n, nd) => n + (a.stars[nd.id] ?? 0), 0);
export const MAX_STARS = ALL_NODES.length * 3;
