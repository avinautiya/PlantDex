import { SPECIES } from '../dex/species';
import { REGIONS, REGION_ORDER, type Region } from './encounter';
import { between, pick, rng, seedOf, type Rng } from './rng';
import type { Dir, RegionId } from './types';

/**
 * Tiles:  . grass   , tall grass (wild encounters)   = path   F flowers   E exit
 *         # tree    ~ water   R rock   H building   S sign   D greenhouse door
 */
export const WALKABLE = new Set(['.', ',', '=', 'F', 'E']);
export const TILE_NAMES: Record<string, string> = { '.': 'grass', ',': 'tall grass', '=': 'path', F: 'flowers', E: 'exit', '#': 'tree', '~': 'water', R: 'rock', H: 'building', S: 'sign', D: 'door' };

export type AvatarKey = 'fox' | 'panda' | 'otter' | 'rabbit' | 'tabby' | 'shiba';
export type Entity = {
  id: string; kind: 'npc' | 'trainer' | 'boss'; role?: 'elder' | 'healer' | 'guide';
  x: number; y: number; name: string; avatar: AvatarKey; lines: string[];
  /** Trainer or boss party. */
  party?: { speciesId: string; level: number }[];
  region?: RegionId;
};
export type Exit = { x: number; y: number; to: string; tx: number; ty: number; dir: Dir; requires?: RegionId };
export type GameMap = { id: string; name: string; region: RegionId | null; w: number; h: number; tiles: string[]; entities: Entity[]; exits: Exit[]; spawn: { x: number; y: number } };

const toRows = (g: string[][]) => g.map((r) => r.join(''));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- hub

function hub(): GameMap {
  const w = 20, h = 18;
  const g: string[][] = Array.from({ length: h }, () => Array<string>(w).fill('.'));
  for (let x = 0; x < w; x++) { g[0][x] = '#'; g[h - 1][x] = '#'; }
  for (let y = 0; y < h; y++) { g[y][0] = '#'; g[y][w - 1] = '#'; }
  const rect = (x0: number, y0: number, x1: number, y1: number, c: string) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c; };
  rect(8, 2, 12, 3, 'H'); g[3][10] = 'D';                 // greenhouse
  rect(10, 4, 10, h - 2, '=');                            // south road
  rect(1, 9, w - 2, 9, '=');                              // east-west road
  rect(15, 1, 15, 8, '=');                                // north road
  rect(2, 2, 3, 3, 'F'); rect(16, 11, 17, 12, 'F'); rect(5, 6, 6, 7, 'F'); rect(13, 5, 14, 6, 'F');
  rect(3, 12, 4, 13, '~'); rect(12, 13, 13, 14, 'R'); rect(6, 15, 7, 15, 'F');
  g[5][11] = 'S';
  g[9][0] = 'E'; g[9][w - 1] = 'E'; g[0][15] = 'E'; g[h - 1][10] = 'E';
  const entities: Entity[] = [
    { id: 'elder', kind: 'npc', role: 'elder', x: 11, y: 6, name: 'Elder Moss', avatar: 'panda', lines: [] },
    { id: 'healer', kind: 'npc', role: 'healer', x: 10, y: 4, name: 'Greenhouse', avatar: 'otter', lines: [] },
    { id: 'hub-guide', kind: 'npc', role: 'guide', x: 6, y: 10, name: 'Ranger Pip', avatar: 'rabbit', lines: ['Natives: befriend them.', 'Blight: push it back.'] },
  ];
  // the healer stands on the door's doorstep
  entities[1].y = 4; entities[1].x = 9;
  const exits: Exit[] = [
    { x: 10, y: h - 1, to: 'prairie', tx: 10, ty: 24, dir: 'up', requires: undefined },
    { x: 15, y: 0, to: 'timbers', tx: 10, ty: 24, dir: 'up', requires: 'prairie' },
    { x: w - 1, y: 9, to: 'creek', tx: 10, ty: 24, dir: 'up', requires: 'timbers' },
    { x: 0, y: 9, to: 'town', tx: 10, ty: 24, dir: 'up', requires: 'creek' },
  ];
  return { id: 'seedhaven', name: 'Seedhaven', region: null, w, h, tiles: toRows(g), entities, exits, spawn: { x: 10, y: 8 } };
}

// ---------------------------------------------------------------- regions

const AVATARS: AvatarKey[] = ['panda', 'otter', 'rabbit', 'tabby', 'shiba'];
const BIOME: Record<RegionId, { trees: number; flowers: number; rocks: number; river: boolean; pond: boolean }> = {
  prairie: { trees: 0.025, flowers: 0.11, rocks: 0.012, river: false, pond: false },
  timbers: { trees: 0.2, flowers: 0.03, rocks: 0.02, river: false, pond: true },
  creek: { trees: 0.1, flowers: 0.04, rocks: 0.015, river: true, pond: false },
  town: { trees: 0.06, flowers: 0.05, rocks: 0.03, river: false, pond: false },
};
const TRAINER_NAMES: Record<RegionId, string[]> = { prairie: ['Ranger Sol', 'Ranger Dune'], timbers: ['Ranger Birch', 'Ranger Fern'], creek: ['Ranger Reed', 'Ranger Brook'], town: ['Ranger Lane', 'Ranger Ivy'] };
const TRAINER_LINES = ['Spar with me?', 'Friendly match!', 'Show me your team!'];

function tipFor(region: Region, r: Rng): string {
  const id = pick(r, region.natives);
  const sp = SPECIES.find((s) => s.id === id)!;
  return `${sp.common}: ${pick(r, sp.marks)}.`;
}

function region(reg: Region): GameMap {
  const w = 20, h = 26;
  const r = rng(seedOf(`map:${reg.id}`));
  const b = BIOME[reg.id];
  const g: string[][] = Array.from({ length: h }, () => Array<string>(w).fill('.'));
  for (let x = 0; x < w; x++) { g[0][x] = '#'; g[h - 1][x] = '#'; }
  for (let y = 0; y < h; y++) { g[y][0] = '#'; g[y][w - 1] = '#'; }
  g[h - 1][10] = 'E';

  // winding two-wide path from the entrance to the boss clearing
  const pathX: number[] = [];
  let x = 10;
  for (let y = h - 2; y >= 2; y--) {
    pathX[y] = x; g[y][x] = '='; g[y][x + 1] = '=';
    if (y > 5 && y < h - 4 && r() < 0.35) x = clamp(x + (r() < 0.5 ? -1 : 1), 3, w - 5);
  }
  const topX = pathX[2];
  for (let y = 1; y <= 3; y++) for (let dx = -3; dx <= 4; dx++) { const xx = topX + dx; if (xx > 0 && xx < w - 1) g[y][xx] = '='; }

  const free = (xx: number, yy: number) => g[yy][xx] === '.';
  const nearPath = (xx: number, yy: number, d: number) => { for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) if (g[yy + dy]?.[xx + dx] === '=') return true; return false; };

  if (b.river) { const ry = Math.floor(h * 0.45); for (let xx = 1; xx < w - 1; xx++) for (const yy of [ry, ry + 1]) if (free(xx, yy)) g[yy][xx] = '~'; }
  if (b.pond) { const cx = between(r, 3, 6), cy = between(r, 8, 12); for (let yy = cy - 1; yy <= cy + 1; yy++) for (let xx = cx - 2; xx <= cx + 2; xx++) if (free(xx, yy) && !nearPath(xx, yy, 1)) g[yy][xx] = '~'; }

  for (let k = 0; k < 8; k++) {
    const cx = between(r, 2, w - 3), cy = between(r, 5, h - 7), rx = between(r, 2, 3), ry = between(r, 2, 3);
    for (let yy = cy - ry; yy <= cy + ry; yy++) for (let xx = cx - rx; xx <= cx + rx; xx++) {
      if (xx < 1 || yy < 4 || xx >= w - 1 || yy >= h - 5 || !free(xx, yy)) continue;
      if (((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1) g[yy][xx] = ',';
    }
  }
  for (let yy = 4; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
    if (!free(xx, yy)) continue;
    const q = r();
    if (!nearPath(xx, yy, 1) && q < b.trees) g[yy][xx] = '#';
    else if (q < b.trees + b.rocks && !nearPath(xx, yy, 1)) g[yy][xx] = 'R';
    else if (q < b.trees + b.rocks + b.flowers) g[yy][xx] = 'F';
  }
  // keep the entrance and boss clearing open
  for (let yy = h - 5; yy <= h - 2; yy++) for (let xx = 6; xx <= 14; xx++) if (g[yy][xx] === '#' || g[yy][xx] === 'R') g[yy][xx] = '.';

  const entities: Entity[] = [];
  const place = (e: Omit<Entity, 'x' | 'y'>, yy: number, side: -1 | 1) => {
    const ex = side < 0 ? pathX[yy] - 1 : pathX[yy] + 2;
    g[yy][ex] = '.';
    entities.push({ ...e, x: ex, y: yy });
  };
  place({ id: `${reg.id}-guide`, kind: 'npc', role: 'guide', name: 'Ranger Lark', avatar: pick(r, AVATARS), lines: [`Tip. ${tipFor(reg, r)}`, `Tip. ${tipFor(reg, r)}`], region: reg.id }, h - 6, -1);
  const names = TRAINER_NAMES[reg.id];
  [Math.round(h * 0.62), Math.round(h * 0.38)].forEach((yy, i) => {
    const party = [0, 1].map(() => ({ speciesId: pick(r, reg.natives), level: between(r, reg.levels[0], reg.levels[1]) }));
    place({ id: `${reg.id}-trainer-${i}`, kind: 'trainer', name: names[i], avatar: pick(r, AVATARS), lines: [pick(r, TRAINER_LINES)], party, region: reg.id }, yy, i % 2 === 0 ? 1 : -1);
  });
  entities.push({ id: `${reg.id}-boss`, kind: 'boss', name: reg.boss.name, avatar: 'tabby', lines: ['Blight spreads here.'], party: [{ speciesId: reg.boss.speciesId, level: reg.boss.level }], x: topX, y: 1, region: reg.id });
  g[1][topX] = '=';

  const hubExit = { prairie: { tx: 10, ty: 16 }, timbers: { tx: 15, ty: 1 }, creek: { tx: 18, ty: 9 }, town: { tx: 1, ty: 9 } }[reg.id];
  return {
    id: reg.id, name: reg.title, region: reg.id, w, h, tiles: toRows(g), entities,
    exits: [{ x: 10, y: h - 1, to: 'seedhaven', tx: hubExit.tx, ty: hubExit.ty, dir: reg.id === 'prairie' ? 'up' : reg.id === 'timbers' ? 'down' : reg.id === 'creek' ? 'left' : 'right' }],
    spawn: { x: 10, y: h - 3 },
  };
}

export const MAPS: Record<string, GameMap> = { seedhaven: hub(), ...Object.fromEntries(REGION_ORDER.map((id) => [id, region(REGIONS[id])])) };

export const tileAt = (m: GameMap, x: number, y: number) => (x < 0 || y < 0 || x >= m.w || y >= m.h ? '#' : m.tiles[y][x]);
export const entityAt = (m: GameMap, x: number, y: number) => m.entities.find((e) => e.x === x && e.y === y);
export const exitAt = (m: GameMap, x: number, y: number) => m.exits.find((e) => e.x === x && e.y === y);
export const DELTA: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/** Can the player stand here (ignoring entities)? */
export const walkable = (m: GameMap, x: number, y: number) => WALKABLE.has(tileAt(m, x, y));
