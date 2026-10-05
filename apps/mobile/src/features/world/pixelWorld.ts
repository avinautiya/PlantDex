/**
 * Procedural pixel-art terrain used by the web preview (native keeps Mapbox).
 * Everything is derived from a tiny biome description so surroundings can adapt
 * to location later: swap `Biome` and the same generator draws a different place.
 */
export type Biome = 'woodland' | 'meadow';
export type Rect = { x: number; y: number; w: number; h: number; fill: string };

export const TILE = 16;
export const COLS = 28;
export const ROWS = 56;
export const WORLD_W = COLS * TILE;
export const WORLD_H = ROWS * TILE;

const PAL = {
  grassA: '#9ED66B', grassB: '#92CC62', grassC: '#A8DE74', tuft: '#6FB354',
  meadowA: '#B4DE76', meadowB: '#A9D56C',
  forestA: '#7DBD5A', forestB: '#72B352',
  water: '#58B4E0', waterDeep: '#3F9BD0', waterHi: '#B8EAF8',
  sand: '#EFD9A0', sandDark: '#D9BE82',
  dirt: '#D9A86A', dirtDark: '#B98749', dirtLight: '#E8BE84',
  plank: '#A3622F', plankDark: '#5E3519',
  trunk: '#7A4B2A', leafD: '#2F7A4B', leafM: '#47A25A', leafL: '#7ED070',
  rock: '#9A97A8', rockL: '#C4C2D0', rockD: '#6C6A7C',
  petal: ['#FF8FB1', '#FFE066', '#FFFFFF', '#B79CFF'],
};

function hash(x: number, y: number, s = 0) {
  let h = Math.imul(x + 374761393, 668265263) ^ Math.imul(y + 1274126177, 2246822519) ^ Math.imul(s + 97, 3266489917);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const riverY = (x: number) => 9 + Math.sin(x / 3.1) * 1.7 + Math.sin(x / 1.4) * 0.35;
const pathX = (y: number) => 13.5 + Math.sin(y / 6.5) * 3.6 + Math.sin(y / 2.7) * 0.5;
const crossY = (x: number) => 38 - Math.sin(x / 4.2) * 2.2 + (x - 14) * 0.18;

const isWater = (tx: number, ty: number) => Math.abs(ty + 0.5 - riverY(tx + 0.5)) < 1.55;
const isShore = (tx: number, ty: number) => !isWater(tx, ty) && Math.abs(ty + 0.5 - riverY(tx + 0.5)) < 2.35;
const isPath = (tx: number, ty: number) => Math.abs(tx + 0.5 - pathX(ty + 0.5)) < 1.1 || Math.abs(ty + 0.5 - crossY(tx + 0.5)) < 1.05;
const isBridge = (tx: number, ty: number) => isWater(tx, ty) && Math.abs(tx + 0.5 - pathX(ty + 0.5)) < 1.5;

function biomeAt(tx: number, ty: number, biome: Biome) {
  const n = Math.sin(tx / 5.3 + ty / 7.1) + Math.sin(tx / 2.9 - ty / 4.3) * 0.6;
  if (biome === 'meadow') return n > 1.1 ? 'forest' : 'meadow';
  return n < -0.35 ? 'meadow' : 'forest';
}

/** Merge horizontal runs of one colour so the SVG stays light. */
function runs(grid: (string | null)[][]): Rect[] {
  const out: Rect[] = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      if (!c) { x++; continue; }
      let e = x + 1;
      while (e < row.length && row[e] === c) e++;
      out.push({ x: x * TILE, y: y * TILE, w: (e - x) * TILE, h: TILE, fill: c });
      x = e;
    }
  });
  return out;
}

/** Draw a sprite given as rows of palette keys; each char is one art pixel. */
function sprite(rows: string[], key: Record<string, string>, ox: number, oy: number, p = 4): Rect[] {
  const out: Rect[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      if (c === '.' || !key[c]) { x++; continue; }
      let e = x + 1;
      while (e < row.length && row[e] === c) e++;
      out.push({ x: ox + x * p, y: oy + y * p, w: (e - x) * p, h: p, fill: key[c] });
      x = e;
    }
  });
  return out;
}

const TREE = [
  '....DDDD....', '..DDMMMMDD..', '.DMMMLLMMMD.', 'DMMLLLMMMMMD', 'DMMLLMMMMMDD', 'DMMMMMMMMMDD',
  '.DMMMMMMMDD.', '..DDMMMDDD..', '....DTTD....', '....DTTD....', '....DTTD....',
];
const PINE = [
  '.....DD.....', '....DMMD....', '....DMLD....', '...DMMLMD...', '..DMMLMMMD..', '...DMMMMD...',
  '..DMMLMMMD..', '.DMMLMMMMMD.', '..DMMMMMMD..', '.DMMMMMMMMD.', 'DDDDDTTDDDDD', '.....TT.....',
];
const ROCK = ['..RRRR..', '.RLLRRR.', 'RLLRRRRD', 'RRRRRRDD', '.DDDDDD.'];
const SPARK = ['..Y..', '..Y..', 'YYWYY', '..Y..', '..Y..'];

export type World = { ground: Rect[]; water: [Rect[], Rect[]]; props: Rect[]; sparkles: { x: number; y: number }[] };

export function buildWorld(biome: Biome = 'woodland'): World {
  const grid: (string | null)[][] = [];
  const hi: [(string | null)[][], (string | null)[][]] = [[], []];
  const detail: Rect[] = [];

  for (let ty = 0; ty < ROWS; ty++) {
    const row: (string | null)[] = [];
    const h0: (string | null)[] = [];
    const h1: (string | null)[] = [];
    for (let tx = 0; tx < COLS; tx++) {
      const r = hash(tx, ty);
      let c: string;
      if (isBridge(tx, ty)) c = ty % 2 ? PAL.plank : '#C07A3E';
      else if (isWater(tx, ty)) c = Math.abs(ty + 0.5 - riverY(tx + 0.5)) > 1.0 ? PAL.waterDeep : PAL.water;
      else if (isPath(tx, ty)) c = r > 0.82 ? PAL.dirtLight : r < 0.14 ? PAL.dirtDark : PAL.dirt;
      else if (isShore(tx, ty)) c = r > 0.5 ? PAL.sand : PAL.sandDark;
      else {
        const b = biomeAt(tx, ty, biome);
        const a = b === 'forest' ? PAL.forestA : b === 'meadow' ? PAL.meadowA : PAL.grassA;
        const bb = b === 'forest' ? PAL.forestB : b === 'meadow' ? PAL.meadowB : PAL.grassB;
        c = (tx + ty) % 2 === 0 ? a : r > 0.7 ? PAL.grassC : bb;
        if (r < 0.07) detail.push({ x: tx * TILE + 4, y: ty * TILE + 8, w: 4, h: 4, fill: PAL.tuft }, { x: tx * TILE + 8, y: ty * TILE + 4, w: 4, h: 8, fill: PAL.tuft });
        else if (b === 'meadow' && r > 0.9) detail.push({ x: tx * TILE + 6, y: ty * TILE + 6, w: 4, h: 4, fill: PAL.petal[Math.floor(hash(tx, ty, 3) * 4)] });
      }
      row.push(c);
      // two-frame water glints
      const wat = isWater(tx, ty) && !isBridge(tx, ty);
      h0.push(wat && hash(tx, ty, 5) > 0.72 ? PAL.waterHi : null);
      h1.push(wat && hash(tx, ty, 6) > 0.72 ? PAL.waterHi : null);
    }
    grid.push(row); hi[0].push(h0); hi[1].push(h1);
  }

  // bridge rails
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
    if (isBridge(tx, ty) && !isBridge(tx - 1, ty)) detail.push({ x: tx * TILE, y: ty * TILE, w: 4, h: TILE, fill: PAL.plankDark });
    if (isBridge(tx, ty) && !isBridge(tx + 1, ty)) detail.push({ x: tx * TILE + TILE - 4, y: ty * TILE, w: 4, h: TILE, fill: PAL.plankDark });
  }

  // props: trees, rocks, sparkles. Skip water, paths, and the player's plaza.
  const props: Rect[] = [];
  const sparkles: { x: number; y: number }[] = [];
  const blocked = (tx: number, ty: number) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 2; dx++) {
      if (isWater(tx + dx, ty + dy) || isPath(tx + dx, ty + dy) || isShore(tx + dx, ty + dy)) return true;
    }
    return Math.hypot(tx - COLS / 2, ty - ROWS / 2) < 5;
  };
  const trees: { x: number; y: number; pine: boolean }[] = [];
  for (let ty = 1; ty < ROWS - 2; ty++) for (let tx = 0; tx < COLS - 2; tx++) {
    const b = biomeAt(tx, ty, biome);
    const density = b === 'forest' ? 0.075 : 0.012;
    if (hash(tx, ty, 11) < density && !blocked(tx, ty) && !trees.some((t) => Math.abs(t.x - tx) < 3 && Math.abs(t.y - ty) < 3)) trees.push({ x: tx, y: ty, pine: hash(tx, ty, 12) > 0.55 });
  }
  trees.sort((a, b) => a.y - b.y).forEach((t) => {
    const key = { D: PAL.leafD, M: PAL.leafM, L: PAL.leafL, T: PAL.trunk };
    props.push({ x: t.x * TILE + 2, y: (t.y + 3) * TILE + 4, w: 44, h: 8, fill: 'rgba(40,90,50,0.28)' });
    props.push(...sprite(t.pine ? PINE : TREE, key, t.x * TILE, t.y * TILE - (t.pine ? 8 : 0)));
  });
  for (let ty = 2; ty < ROWS - 2; ty++) for (let tx = 1; tx < COLS - 2; tx++) {
    if (hash(tx, ty, 21) < 0.012 && !blocked(tx, ty) && !trees.some((t) => Math.abs(t.x - tx) < 3 && Math.abs(t.y - ty) < 4)) {
      props.push(...sprite(ROCK, { R: PAL.rock, L: PAL.rockL, D: PAL.rockD }, tx * TILE, ty * TILE, 4));
    }
  }
  [[8, 24], [19, 31], [6, 44], [21, 16]].forEach(([tx, ty]) => { if (!isWater(tx, ty) && !isPath(tx, ty)) sparkles.push({ x: tx * TILE, y: ty * TILE }); });

  return { ground: [...runs(grid), ...detail], water: [runs(hi[0]), runs(hi[1])], props, sparkles };
}

export const SPARKLE_SPRITE = (fill: { Y: string; W: string }) => sprite(SPARK, fill, 0, 0, 4);
