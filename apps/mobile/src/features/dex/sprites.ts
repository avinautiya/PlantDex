import { px } from '../../design/pixel';
import type { Palette, SpriteKind } from './species';

/** Procedural 12x12 pixel sprites: draw shapes, then add an ink outline automatically. */
export const SPRITE_SIZE = 12;
export type Grid = (string | null)[][];

const STEM = '#4FA85A';
const WOOD = '#7A4B2A';

const blank = (): Grid => Array.from({ length: SPRITE_SIZE }, () => Array<string | null>(SPRITE_SIZE).fill(null));
const set = (g: Grid, x: number, y: number, c: string) => { if (x >= 0 && y >= 0 && x < SPRITE_SIZE && y < SPRITE_SIZE) g[y][x] = c; };
const rect = (g: Grid, x: number, y: number, w: number, h: number, c: string) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(g, x + i, y + j, c); };
const disc = (g: Grid, cx: number, cy: number, rx: number, ry: number, c: string) => {
  for (let y = 0; y < SPRITE_SIZE; y++) for (let x = 0; x < SPRITE_SIZE; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) g[y][x] = c;
};
const pts = (g: Grid, list: [number, number][], c: string) => list.forEach(([x, y]) => set(g, x, y, c));
/** Same stable pseudo-random for every platform. */
const rnd = (a: number, b: number) => { const h = Math.imul(a * 73856093 ^ b * 19349663, 2654435761); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };

function outline(g: Grid): Grid {
  const out = g.map((r) => [...r]);
  for (let y = 0; y < SPRITE_SIZE; y++) for (let x = 0; x < SPRITE_SIZE; x++) {
    if (g[y][x]) continue;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy]?.[x + dx]);
    if (near) out[y][x] = px.ink;
  }
  return out;
}

const draw: Record<SpriteKind, (g: Grid, p: Required<Palette>) => void> = {
  tree: (g, p) => {
    rect(g, 5, 8, 2, 3, p.T); pts(g, [[4, 10], [7, 10]], p.T);
    disc(g, 5.5, 4.4, 4.3, 3.8, p.L);
    for (let y = 5; y < 9; y++) for (let x = 0; x < SPRITE_SIZE; x++) if (g[y][x] === p.L && (x + y) % 3 !== 0) g[y][x] = p.D;
    pts(g, [[3, 2], [4, 1], [7, 2], [8, 4], [4, 4]], p.S);
  },
  blossomTree: (g, p) => {
    rect(g, 5, 8, 2, 3, p.T); pts(g, [[4, 10], [7, 10]], p.T);
    disc(g, 5.5, 4.4, 4.3, 3.8, p.P);
    for (let y = 5; y < 9; y++) for (let x = 0; x < SPRITE_SIZE; x++) if (g[y][x] === p.P && (x + y) % 2 === 0) g[y][x] = p.D;
    pts(g, [[3, 2], [5, 1], [7, 3], [8, 5], [4, 4], [6, 6], [2, 4]], p.S);
  },
  conifer: (g, p) => {
    const widths = [2, 2, 4, 4, 6, 6, 8, 8];
    widths.forEach((w, i) => { rect(g, 6 - w / 2, 1 + i, w, 1, p.L); if (w > 2) rect(g, 6 + Math.floor(w / 4), 1 + i, Math.ceil(w / 4), 1, p.D); });
    rect(g, 5, 9, 2, 2, p.T); pts(g, [[4, 6], [8, 8], [5, 4]], p.S);
  },
  daisy: (g, p) => {
    rect(g, 6, 7, 1, 4, STEM); pts(g, [[5, 9], [4, 8], [7, 8], [8, 7]], STEM);
    disc(g, 6, 4, 3.6, 3.6, p.P); pts(g, [[6, 0], [6, 8], [2, 4], [10, 4]], p.S);
    disc(g, 6, 4, 1.7, 1.7, p.C);
  },
  sunflower: (g, p) => {
    rect(g, 6, 8, 1, 3, STEM); pts(g, [[4, 9], [5, 9], [7, 9], [8, 9]], STEM);
    disc(g, 5.5, 4.2, 4.9, 4.4, p.P); disc(g, 5.5, 4.2, 2.7, 2.5, p.C);
    pts(g, [[5, 4], [6, 3], [4, 5]], '#8C5A2E');
  },
  cone: (g, p) => {
    rect(g, 6, 7, 1, 4, STEM); pts(g, [[5, 9], [4, 8], [8, 9]], STEM);
    disc(g, 6, 3.2, 1.7, 2.7, p.C); pts(g, [[5, 2], [6, 1]], p.S);
    pts(g, [[3, 5], [4, 6], [2, 6], [3, 7], [9, 5], [8, 6], [10, 6], [9, 7], [5, 7], [7, 7]], p.P);
  },
  spike: (g, p) => {
    rect(g, 6, 7, 1, 4, p.L); pts(g, [[4, 9], [5, 8], [8, 9], [7, 8], [3, 10], [9, 10]], p.L);
    [[6, 0, 1], [5, 1, 3], [5, 2, 3], [4, 3, 4], [4, 4, 4], [5, 5, 3], [5, 6, 3]].forEach(([x, y, w]) => rect(g, x, y, w, 1, p.P));
    pts(g, [[6, 0], [6, 1], [5, 3], [7, 4]], p.S);
  },
  grass: (g, p) => {
    // three spaced blades so the auto-outline does not merge them into a blob
    const blades: [number, number, number][] = [[2, 1, 8], [6, 6, 10], [10, 11, 7]];
    blades.forEach(([x0, xt, h]) => { for (let i = 0; i < h; i++) set(g, Math.round(x0 + ((xt - x0) * i) / h), 11 - i, p.L); set(g, xt, 11 - h, p.P); set(g, xt, 10 - h, p.S); });
    pts(g, [[4, 10], [4, 9], [8, 10], [8, 9]], p.L);
  },
  cactus: (g, p) => {
    disc(g, 6, 7.4, 2.9, 3.4, p.L); disc(g, 3.2, 4.4, 2.2, 2.6, p.L); disc(g, 8.8, 3.6, 2.2, 2.6, p.L);
    pts(g, [[5, 6], [7, 8], [3, 4], [9, 3], [6, 9], [4, 7]], p.D);
    pts(g, [[8, 0], [9, 0], [3, 2]], p.P); pts(g, [[10, 2], [3, 1]], p.S);
  },
  shrub: (g, p) => {
    disc(g, 6, 6.6, 5, 3.6, p.L);
    for (let y = 7; y < 11; y++) for (let x = 0; x < SPRITE_SIZE; x++) if (g[y][x] === p.L && (x + y) % 2) g[y][x] = p.D;
    pts(g, [[3, 5], [4, 5], [7, 4], [8, 4], [5, 7], [8, 7], [3, 8], [6, 3]], p.P); pts(g, [[3, 4], [7, 3], [5, 6]], p.S);
    rect(g, 5, 10, 2, 1, WOOD);
  },
  vine: (g, p) => {
    rect(g, 6, 5, 1, 6, p.D);
    disc(g, 6, 2.8, 2.1, 2.4, p.L); disc(g, 3, 6, 2.3, 1.8, p.L); disc(g, 9, 6, 2.3, 1.8, p.L);
    pts(g, [[6, 1], [2, 6], [10, 6]], p.S); pts(g, [[6, 3], [4, 6], [8, 6]], p.D);
  },
  puff: (g, p) => {
    rect(g, 6, 7, 1, 4, p.L); pts(g, [[4, 9], [5, 9], [7, 9], [8, 9]], p.L);
    disc(g, 6, 3.2, 3.6, 3.4, p.S);
    for (let i = 0; i < 12; i++) set(g, Math.floor(rnd(i, 3) * 8) + 2, Math.floor(rnd(i, 7) * 7), rnd(i, 11) > 0.5 ? p.P : p.S);
    pts(g, [[6, 3], [5, 4], [7, 4]], p.C);
  },
  bell: (g, p) => {
    rect(g, 6, 0, 1, 3, p.L); pts(g, [[4, 1], [3, 0], [8, 1], [9, 0]], p.L);
    rect(g, 5, 3, 3, 1, p.P); rect(g, 4, 4, 5, 2, p.P); rect(g, 3, 6, 7, 2, p.P); pts(g, [[2, 8], [10, 8]], p.P);
    rect(g, 6, 8, 1, 3, p.C); pts(g, [[5, 11], [7, 11]], p.C); pts(g, [[5, 4]], '#FFFFFF');
  },
};

const DEFAULTS: Required<Palette> = { L: STEM, D: '#2F7A45', P: '#E86A9A', S: '#FFFFFF', C: '#F5B83D', T: WOOD };
const cache = new Map<string, Grid>();

export function spriteGrid(kind: SpriteKind, pal: Palette): Grid {
  const key = kind + JSON.stringify(pal);
  let grid = cache.get(key);
  if (!grid) {
    const g = blank();
    draw[kind](g, { ...DEFAULTS, ...pal });
    grid = outline(g);
    cache.set(key, grid);
  }
  return grid;
}
