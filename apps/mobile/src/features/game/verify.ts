import type { Species } from '../dex/species';

/**
 * "Spot the mistake" community review. SIMULATED observations stand in for other people's records until there is a backend.
 * Each item claims a species but the observer's description (a clue) really belongs to `actualId`.
 * Players compare the clue with the claimed species' field guide entry and vote.
 */
export type Vote = 'agree' | 'disagree' | 'unsure';
export type VerifyItem = { id: string; observer: string; claimedId: string; actualId: string; clue: string; cell: string };

const OBSERVERS = ['Kestrel', 'Fernwick', 'MossMapper', 'Sage_9', 'OakAndAsh', 'Wren'];

function seedOf(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed: number) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Two of the actual species' field marks, phrased as the observer's notes. */
function clueFrom(actual: Species, r: () => number): string {
  const marks = [...actual.marks];
  const first = marks.splice(Math.floor(r() * marks.length), 1)[0];
  const second = marks[Math.floor(r() * marks.length)];
  return `${first}. ${second}.`;
}

export function verifyQueue(dayKey: string, species: Species[], count = 6): VerifyItem[] {
  const r = rng(seedOf(`verify:${dayKey}`));
  const items: VerifyItem[] = [];
  const used = new Set<string>();
  for (let i = 0; i < count; i++) {
    let actual = species[Math.floor(r() * species.length)];
    for (let k = 0; k < 8 && used.has(actual.id); k++) actual = species[Math.floor(r() * species.length)];
    used.add(actual.id);
    const correct = r() < 0.65;
    const decoys = species.filter((s) => s.id !== actual.id && s.form === actual.form);
    const pool = decoys.length ? decoys : species.filter((s) => s.id !== actual.id);
    const claimed = correct ? actual : pool[Math.floor(r() * pool.length)];
    items.push({ id: `v-${dayKey}-${i}`, observer: OBSERVERS[Math.floor(r() * OBSERVERS.length)], claimedId: claimed.id, actualId: actual.id, clue: clueFrom(actual, r), cell: `${Math.floor(r() * 90000 + 10000)}` });
  }
  return items;
}

export type Judgement = { correct: boolean | null; points: number };
/** 'unsure' is always safe (1 point, no accuracy change). A right call earns 8, a wrong one 2 (you still learned something). */
export function judge(item: VerifyItem, vote: Vote): Judgement {
  if (vote === 'unsure') return { correct: null, points: 1 };
  const claimIsRight = item.claimedId === item.actualId;
  const correct = (vote === 'agree') === claimIsRight;
  return { correct, points: correct ? 8 : 2 };
}

export type Review = { kind: 'confirmed' } | { kind: 'disputed'; suggestedId: string };

/**
 * SIMULATED community review of the player's own observation. Unsure IDs are confirmed half the time,
 * confident ones 88% of the time; otherwise reviewers suggest a look-alike of the same plant type.
 * `roll` and `pickRoll` are random numbers in [0, 1) (injected so this stays testable).
 */
export function communityReview(speciesId: string, confidence: 'sure' | 'likely' | 'unsure', all: Species[], roll: number, pickRoll: number): Review {
  if (roll < (confidence === 'unsure' ? 0.5 : 0.88)) return { kind: 'confirmed' };
  const sp = all.find((x) => x.id === speciesId);
  const decoys = all.filter((x) => x.id !== speciesId && (!sp || x.form === sp.form));
  const pool = decoys.length ? decoys : all.filter((x) => x.id !== speciesId);
  return { kind: 'disputed', suggestedId: pool[Math.floor(pickRoll * pool.length)].id };
}
