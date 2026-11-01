import { SPECIES } from '../dex/species';
import { REGIONS, REGION_ORDER, type Region } from './encounter';
import { between, pick, rng, seedOf, type Rng } from './rng';
import type { Cond, Cmd } from './script';
import { SCENES } from './story';
import type { Dir, RegionId, Type } from './types';
import { TRAIL_LANDMARKS, TRAIL_TRIALS } from './trailContent';

/**
 * Tiles
 *  outdoors: . grass  , tall grass  = path  F flowers  E exit  # tree  ~ water  R rock  H building  S sign  D greenhouse door
 *  doors:    d walk-through door      X sealed vault door
 *  indoors:  f floor  r rug  W wall  k shelf  P pedestal
 *  props:    C chest (closed)  c chest (open)
 *  scenery (solid): B bush  L log  T fence  Z campfire  N lamp post  O fountain  Y hay bale  U valve
 *  J ledge: hop down over it (two tiles), never up
 *  interior props (solid): V window  K table  G planter box  Q potted plant
 *  obstacles that a plant type clears: v vines (LEAF)  b boulder (ROOT)  w lily bed (BLOOM)
 */
export const WALKABLE = new Set(['.', ',', '=', 'F', 'E', 'd', 'f', 'r']);
export const OBSTACLE: Record<string, Type> = { v: 'LEAF', b: 'ROOT', w: 'BLOOM' };
export const OBSTACLE_NAME: Record<string, string> = { v: 'vines', b: 'boulder', w: 'lily bed' };

export type AvatarKey = 'fox' | 'panda' | 'otter' | 'rabbit' | 'tabby' | 'shiba';
export type Scene = { when?: Cond; run: Cmd[] };
export type Entity = {
  id: string; kind: 'npc' | 'trainer' | 'boss'; x: number; y: number; name: string; avatar: AvatarKey;
  /** First scene whose condition holds runs on talk. */
  scenes: Scene[];
  visible?: Cond;
  /** Species drawn for bosses (and shown after the habitat is saved). */
  sprite?: string;
  region?: RegionId;
  /** Everbloom Co. uniform (red cap). */
  crew?: boolean;
  /** Strolls within this many tiles of where it stands. */
  wander?: number;
};
export type Exit = { x: number; y: number; to: string; tx: number; ty: number; dir: Dir; when?: Cond; deny?: Cmd[] };
export type Interact = { x: number; y: number; scenes: Scene[] };
export type Trigger = { id: string; x: number; y: number; when?: Cond; run: Cmd[] };
export type OnEnter = { id: string; when?: Cond; run: Cmd[] };
/** Things lying on the ground. Walk over them to collect. */
export type Pickup = { id: string; x: number; y: number; kind: 'dew' | 'seed' | 'nectar' | 'lore'; n?: number; note?: number };
export type GameMap = {
  id: string; name: string; region: RegionId | null; indoor: boolean; w: number; h: number; tiles: string[];
  entities: Entity[]; exits: Exit[]; interact: Interact[]; triggers: Trigger[]; onEnter: OnEnter[]; pickups: Pickup[]; spawn: { x: number; y: number };
};

export const REGION_W = 26;
export const REGION_H = 40;
export const ENTRY_X = 13;
/** Row of the thorn wall that seals the Johnsongrass King's corner of the prairie. */
export const THORN_ROW = 4;

// ---------------------------------------------------------------- grid helpers

type G = string[][];
const grid = (w: number, h: number, fill: string): G => Array.from({ length: h }, () => Array<string>(w).fill(fill));
const rect = (g: G, x0: number, y0: number, x1: number, y1: number, c: string) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (g[y]?.[x] !== undefined) g[y][x] = c; };
const border = (g: G, c: string) => { const h = g.length, w = g[0].length; rect(g, 0, 0, w - 1, 0, c); rect(g, 0, h - 1, w - 1, h - 1, c); rect(g, 0, 0, 0, h - 1, c); rect(g, w - 1, 0, w - 1, h - 1, c); };
const rows = (g: G) => g.map((r) => r.join(''));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const scenes = (id: string): Scene[] => SCENES[id] ?? [];

function blank(id: string, name: string, region: RegionId | null, indoor: boolean, g: G): GameMap {
  return { id, name, region, indoor, w: g[0].length, h: g.length, tiles: rows(g), entities: [], exits: [], interact: [], triggers: [], onEnter: [], pickups: [], spawn: { x: 1, y: 1 } };
}
const npc = (id: string, name: string, avatar: AvatarKey, x: number, y: number, visible?: Cond): Entity => ({ id, kind: 'npc', name, avatar, x, y, scenes: scenes(id), visible });

// ---------------------------------------------------------------- hub

function hub(): GameMap {
  const g = grid(24, 20, '.');
  border(g, '#');
  rect(g, 3, 2, 7, 3, 'H'); g[3][5] = 'D';                    // greenhouse
  rect(g, 10, 2, 14, 4, 'H'); g[4][12] = 'd';                  // elder's hall
  rect(g, 16, 2, 20, 3, 'H'); g[3][18] = 'd';                  // library
  rect(g, 12, 5, 12, 18, '='); rect(g, 10, 5, 14, 5, '='); rect(g, 1, 10, 22, 10, '='); rect(g, 21, 1, 21, 9, '='); rect(g, 18, 4, 18, 4, '=');
  rect(g, 2, 5, 3, 6, 'F'); rect(g, 16, 6, 18, 7, 'F'); rect(g, 5, 12, 6, 13, 'F'); rect(g, 17, 12, 18, 13, 'F');
  rect(g, 2, 15, 4, 16, '~'); rect(g, 16, 15, 17, 16, 'R'); rect(g, 7, 17, 9, 17, 'F');
  [[5, 8], [19, 9], [8, 14], [20, 14], [3, 12], [14, 16]].forEach(([x, y]) => { g[y][x] = '#'; });
  g[6][13] = 'S';
  // village life: lamps, fountain, fences, bushes, hay, a campsite and a cottage
  [[11, 9], [13, 9], [11, 11], [13, 11]].forEach(([x, y]) => { g[y][x] = 'N'; });
  g[7][15] = 'O'; rect(g, 1, 7, 4, 7, 'T'); [[6, 5], [8, 5], [15, 5], [19, 5], [20, 7], [3, 11], [9, 13]].forEach(([x, y]) => { g[y][x] = 'B'; });
  rect(g, 19, 12, 20, 12, 'Y'); rect(g, 19, 16, 19, 16, 'Z'); rect(g, 17, 17, 18, 17, 'L'); rect(g, 2, 17, 5, 18, 'H'); g[17][14] = 'B'; g[16][8] = 'L';
  g[19][12] = 'E'; g[0][21] = 'E'; g[10][23] = 'E'; g[10][0] = 'E';
  const m = blank('seedhaven', 'Seedhaven', null, false, g);
  m.spawn = { x: 12, y: 12 };
  m.entities = [
    npc('pip', 'Pip', 'rabbit', 11, 7),
    npc('dewey', 'Dewey', 'shiba', 14, 9),
    npc('villager1', 'Neighbor Wren', 'otter', 8, 9),
    npc('villager2', 'Neighbor Ash', 'tabby', 16, 11),
    npc('camper', 'Camper Hazel', 'shiba', 20, 15),
    npc('gardener', 'Gardener Reed', 'rabbit', 4, 9),
    npc('kid', 'Little Moss', 'otter', 8, 11),
  ];
  m.entities.forEach((e) => { if (['villager1', 'villager2', 'camper', 'gardener', 'kid'].includes(e.id)) e.wander = 3; });
  m.exits = [
    { x: 12, y: 4, to: 'hall', tx: 6, ty: 8, dir: 'up' },
    { x: 18, y: 3, to: 'library', tx: 6, ty: 7, dir: 'up' },
    { x: 12, y: 19, to: 'prairie', tx: ENTRY_X, ty: REGION_H - 2, dir: 'up', when: { flag: 'prologue_done' }, deny: [{ c: 'say', who: 'Gate', text: 'Talk to Elder Moss first.' }] },
    { x: 21, y: 0, to: 'timbers', tx: ENTRY_X, ty: REGION_H - 2, dir: 'up', when: { flag: 'ch1_done' }, deny: [{ c: 'say', who: 'Gate', text: 'Overgrown with Blight. Finish the prairie first.' }] },
    { x: 23, y: 10, to: 'creek', tx: ENTRY_X, ty: REGION_H - 2, dir: 'up', when: { flag: 'ch2_done' }, deny: [{ c: 'say', who: 'Gate', text: 'Overgrown with Blight. Finish the timbers first.' }] },
    { x: 0, y: 10, to: 'town', tx: ENTRY_X, ty: REGION_H - 2, dir: 'up', when: { flag: 'ch3_done' }, deny: [{ c: 'say', who: 'Gate', text: 'Overgrown with Blight. Finish Creek Bottom first.' }] },
  ];
  m.interact = [{ x: 5, y: 3, scenes: scenes('greenhouse') }, { x: 13, y: 6, scenes: scenes('sign_hub') }];
  m.triggers = [16, 17].map((y) => ({ id: `bram_gate_${y}`, x: 12, y, when: { all: [{ flag: 'prologue_done' }, { not: 'bram_intro' }] }, run: scenes('bram_gate')[0].run }));
  return m;
}

// ---------------------------------------------------------------- interiors

function hall(): GameMap {
  const g = grid(12, 10, 'f');
  border(g, 'W'); rect(g, 5, 2, 6, 8, 'r'); rect(g, 1, 1, 2, 1, 'k'); rect(g, 9, 1, 10, 1, 'k');
  g[0][6] = 'X'; g[9][6] = 'd';
  g[0][3] = 'V'; g[0][9] = 'V';
  [[1, 8], [10, 8], [1, 2], [10, 2]].forEach(([x, y]) => { g[y][x] = 'Q'; });
  rect(g, 8, 4, 9, 4, 'K'); rect(g, 1, 5, 1, 6, 'G'); rect(g, 10, 5, 10, 6, 'G');
  const m = blank('hall', "Elder's Hall", null, true, g);
  m.spawn = { x: 6, y: 8 };
  m.entities = [npc('elder', 'Elder Moss', 'panda', 4, 3), npc('apprentice', 'Apprentice Sage', 'rabbit', 9, 6), npc('scribe', 'Scribe Linden', 'otter', 3, 7)];
  m.exits = [
    { x: 6, y: 9, to: 'seedhaven', tx: 12, ty: 5, dir: 'down' },
    { x: 6, y: 0, to: 'vault', tx: 10, ty: 26, dir: 'up' },
  ];
  m.interact = [{ x: 6, y: 0, scenes: scenes('vault_door') }];
  return m;
}

function library(): GameMap {
  const g = grid(12, 9, 'f');
  border(g, 'W'); rect(g, 1, 1, 4, 1, 'k'); rect(g, 7, 1, 10, 1, 'k'); rect(g, 5, 2, 6, 7, 'r');
  g[8][6] = 'd';
  g[0][2] = 'V'; g[0][9] = 'V';
  rect(g, 2, 5, 3, 5, 'K'); rect(g, 8, 5, 9, 5, 'K');
  [[1, 7], [10, 7], [1, 3], [10, 3]].forEach(([x, y]) => { g[y][x] = 'Q'; });
  const m = blank('library', 'Seed Library', null, true, g);
  m.spawn = { x: 6, y: 7 };
  m.entities = [npc('fern', 'Librarian Fern', 'otter', 4, 3), npc('reader1', 'Student Ivy', 'tabby', 3, 6), npc('reader2', 'Old Pecan', 'panda', 9, 4)];
  m.exits = [{ x: 6, y: 8, to: 'seedhaven', tx: 18, ty: 4, dir: 'down' }];
  return m;
}

function hollow(): GameMap {
  const g = grid(16, 14, 'f');
  border(g, 'W');
  rect(g, 7, 1, 7, 12, 'W'); g[6][7] = 'v';                     // vines in the dividing wall (to Birch)
  rect(g, 8, 8, 14, 8, 'W'); rect(g, 11, 8, 12, 8, 'b');       // boulders in the right room
  rect(g, 1, 3, 6, 3, 'W'); g[3][3] = 'b';                      // chest alcove in the left room
  g[2][1] = 'C';
  rect(g, 1, 12, 6, 12, 'f');
  g[13][8] = 'd';
  const m = blank('hollow', 'Hollow Oak', 'timbers', true, g);
  m.spawn = { x: 8, y: 12 };
  m.entities = [
    npc('birch', 'Warden Birch', 'otter', 3, 6),
    { id: 'timbers-boss', kind: 'boss', name: 'Privet Thicket', avatar: 'tabby', x: 12, y: 3, region: 'timbers', sprite: 'privet', scenes: scenes('timbers-boss') },
  ];
  m.exits = [{ x: 8, y: 13, to: 'timbers', tx: 10, ty: 3, dir: 'down' }];
  m.interact = [{ x: 1, y: 2, scenes: scenes('chest_crate') }];
  return m;
}

function nursery(): GameMap {
  const g = grid(16, 12, 'f');
  border(g, 'W'); rect(g, 2, 3, 4, 3, 'k'); rect(g, 11, 3, 13, 3, 'k'); rect(g, 7, 2, 8, 9, 'r');
  g[11][8] = 'd';
  g[0][4] = 'V'; g[0][11] = 'V';
  rect(g, 2, 8, 4, 8, 'G'); rect(g, 11, 8, 13, 8, 'G');
  [[1, 1], [14, 1], [1, 10], [14, 10]].forEach(([x, y]) => { g[y][x] = 'Q'; });
  const m = blank('nursery', 'Everbloom Nursery', 'town', true, g);
  m.spawn = { x: 8, y: 10 };
  m.entities = [
    npc('mayor', 'Mayor Bright', 'shiba', 5, 6, { not: 'nursery_done' }),
    npc('mayor2', 'Mayor Bright', 'shiba', 5, 6, { flag: 'nursery_done' }),
    npc('juniper_nursery', 'Juniper', 'tabby', 10, 6, { flag: 'ch3_done' }),
    npc('nursery_hand', 'Nursery Hand Pim', 'rabbit', 3, 6),
  ];
  m.exits = [{ x: 8, y: 11, to: 'town', tx: 10, ty: 3, dir: 'down' }];
  m.onEnter = [{ id: 'nursery_scene', when: { not: 'nursery_done' }, run: SCENES.nursery_enter?.[0]?.run ?? [] }];
  return m;
}

function vault(): GameMap {
  const g = grid(22, 28, 'f');
  border(g, 'W');
  const wall = (y: number) => { rect(g, 1, y, 20, y, 'W'); };
  wall(22); rect(g, 10, 22, 11, 22, 'v');
  wall(16); rect(g, 10, 16, 11, 16, 'b');
  wall(11); rect(g, 10, 11, 11, 11, 'f');
  wall(6); rect(g, 10, 6, 11, 6, 'X');
  rect(g, 15, 12, 15, 15, 'W'); rect(g, 15, 13, 15, 14, 'w'); // lily gap to the side room
  rect(g, 10, 17, 11, 21, 'r');
  g[12][19] = 'C';
  [[7, 8], [9, 8], [12, 8], [14, 8]].forEach(([x, y]) => { g[y][x] = 'P'; });
  g[27][10] = 'd';
  const m = blank('vault', 'The Seed Vault', null, true, g);
  m.spawn = { x: 10, y: 26 };
  m.entities = [
    npc('juniper_vault', 'Juniper', 'tabby', 12, 25, { all: [{ flag: 'vault_open' }, { not: 'heart_down' }] }),
    npc('bram_vault', 'Bram Gale', 'shiba', 8, 24, { all: [{ flag: 'rival_turned' }, { not: 'heart_down' }] }),
    { id: 'heart', kind: 'boss', name: 'The Blight Heart', avatar: 'tabby', x: 10, y: 2, sprite: 'tallow', scenes: scenes('heart'), visible: { not: 'heart_down' } },
  ];
  m.exits = [{ x: 10, y: 27, to: 'hall', tx: 6, ty: 1, dir: 'down' }];
  m.interact = [
    { x: 7, y: 8, scenes: scenes('ped1') }, { x: 9, y: 8, scenes: scenes('ped2') }, { x: 12, y: 8, scenes: scenes('ped3') }, { x: 14, y: 8, scenes: scenes('ped4') },
    { x: 19, y: 12, scenes: scenes('chest_vault') },
    { x: 10, y: 6, scenes: scenes('altar_door') }, { x: 11, y: 6, scenes: scenes('altar_door') },
  ];
  m.onEnter = [{ id: 'vault_enter', when: { not: 'vault_seen' }, run: SCENES.vault_enter?.[0]?.run ?? [] }];
  m.pickups = [{ id: 'note5', x: 2, y: 24, kind: 'lore', note: 5 }];
  return m;
}

// ---------------------------------------------------------------- generated habitats

const AVATARS: AvatarKey[] = ['panda', 'otter', 'rabbit', 'tabby', 'shiba'];
const BIOME: Record<RegionId, { trees: number; flowers: number; rocks: number; river: boolean; pond: boolean }> = {
  prairie: { trees: 0.025, flowers: 0.11, rocks: 0.012, river: false, pond: false },
  timbers: { trees: 0.2, flowers: 0.03, rocks: 0.02, river: false, pond: true },
  creek: { trees: 0.1, flowers: 0.04, rocks: 0.015, river: true, pond: false },
  town: { trees: 0.06, flowers: 0.05, rocks: 0.03, river: false, pond: false },
};
const TRAINER_NAMES: Record<RegionId, string[]> = { prairie: ['Ranger Dune', 'Ranger Clover', 'Ranger Sol Jr.'], timbers: ['Ranger Fern', 'Ranger Hickory', 'Ranger Briar'], creek: ['Ranger Brook', 'Ranger Willow', 'Ranger Pebble'], town: ['Ranger Lane', 'Ranger Ivy', 'Ranger Cobble'] };
const WANDERERS: Record<RegionId, { name: string; line: string }[]> = {
  prairie: [{ name: 'Beekeeper Mae', line: 'Bees need blooms from spring to fall.' }, { name: 'Hiker Tom', line: 'This used to be a sea of grass. Now look.' }],
  timbers: [{ name: 'Birder Jay', line: 'Berries feed the birds. Privet berries spread the Blight.' }, { name: 'Forager Lu', line: 'Never eat a plant unless an expert says so.' }],
  creek: [{ name: 'Angler Cy', line: 'Roots hold the bank. Reed canes just clog it.' }, { name: 'Kid Poppy', line: 'Cottonwood fluff is like summer snow!' }],
  town: [{ name: 'Shopkeeper Vi', line: 'Folks keep asking for native plants now.' }, { name: 'Jogger Max', line: 'Callery pears smell awful in spring.' }],
};
const TRAINER_LINES = ['Spar with me?', 'Friendly match!', 'Show me your team!'];

function tipLine(reg: Region, r: Rng): string {
  const id = pick(r, reg.natives);
  const sp = SPECIES.find((x) => x.id === id)!;
  return `${sp.common}: ${pick(r, sp.marks)}.`;
}

type Built = { map: GameMap; pathX: number[]; topX: number };

function region(reg: Region): Built {
  const w = REGION_W, h = REGION_H;
  const r = rng(seedOf(`map:${reg.id}`));
  const b = BIOME[reg.id];
  const g = grid(w, h, '.');
  border(g, '#');
  g[h - 1][ENTRY_X] = 'E';

  const pathX: number[] = [];
  let x = ENTRY_X;
  for (let y = h - 2; y >= 2; y--) {
    pathX[y] = x; g[y][x] = '='; g[y][x + 1] = '=';
    if (y > 5 && y < h - 4 && r() < 0.4) x = clamp(x + (r() < 0.5 ? -1 : 1), 4, w - 6);
  }
  const topX = pathX[2];
  for (let y = 1; y <= 3; y++) for (let dx = -3; dx <= 4; dx++) { const xx = topX + dx; if (xx > 0 && xx < w - 1) g[y][xx] = '='; }

  const free = (xx: number, yy: number) => g[yy][xx] === '.';
  const nearPath = (xx: number, yy: number, d: number) => { for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) if (g[yy + dy]?.[xx + dx] === '=') return true; return false; };

  if (b.river) { const ry = Math.floor(h * 0.45); for (let xx = 1; xx < w - 1; xx++) for (const yy of [ry, ry + 1]) if (free(xx, yy)) g[yy][xx] = '~'; }
  const pond = (cx: number, cy: number, rw: number, rh: number) => { for (let yy = cy - rh; yy <= cy + rh; yy++) for (let xx = cx - rw; xx <= cx + rw; xx++) if (xx > 0 && yy > 3 && xx < w - 1 && yy < h - 5 && free(xx, yy) && !nearPath(xx, yy, 2) && ((xx - cx) / rw) ** 2 + ((yy - cy) / rh) ** 2 <= 1.1) g[yy][xx] = '~'; };
  if (b.pond) { pond(between(r, 4, 8), between(r, 10, 14), 3, 2); pond(between(r, w - 9, w - 5), between(r, 24, 30), 3, 2); }
  else if (reg.id !== 'town') pond(between(r, 4, 7), between(r, 22, 28), 2, 1);
  for (let k = 0; k < 15; k++) {
    const cx = between(r, 2, w - 3), cy = between(r, 5, h - 7), rx = between(r, 2, 4), ry = between(r, 2, 4);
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
  // groves, bushes, logs and fence runs so no stretch of ground feels bare
  for (let k = 0; k < 5; k++) { const cx = between(r, 2, w - 3), cy = between(r, 6, h - 8); for (let n = 0; n < 7; n++) { const xx = cx + between(r, -2, 2), yy = cy + between(r, -2, 2); if (xx > 0 && yy > 3 && xx < w - 1 && yy < h - 5 && free(xx, yy) && !nearPath(xx, yy, 2)) g[yy][xx] = reg.id === 'prairie' ? 'B' : '#'; } }
  for (let yy = 4; yy < h - 5; yy++) for (let xx = 1; xx < w - 1; xx++) { if (!free(xx, yy) || nearPath(xx, yy, 1)) continue; const q = r(); if (q < 0.012) g[yy][xx] = 'B'; else if (q < 0.018) g[yy][xx] = 'L'; }
  if (reg.id === 'prairie' || reg.id === 'town') for (let k = 0; k < 3; k++) { const fy = between(r, 8, h - 10), fx = r() < 0.5 ? between(r, 1, 3) : between(r, w - 8, w - 5); for (let n = 0; n < 5; n++) if (fx + n < w - 1 && free(fx + n, fy)) g[fy][fx + n] = 'T'; }
  for (let yy = h - 5; yy <= h - 2; yy++) for (let xx = ENTRY_X - 4; xx <= ENTRY_X + 4; xx++) if (g[yy][xx] !== '=' && g[yy][xx] !== 'E') g[yy][xx] = '.';

  const m = blank(reg.id, reg.title, reg.id, false, g);
  m.spawn = { x: ENTRY_X, y: h - 3 };
  const place = (e: Omit<Entity, 'x' | 'y'>, yy: number, side: -1 | 1) => {
    const ex = side < 0 ? pathX[yy] - 1 : pathX[yy] + 2;
    g[yy][ex] = '.';
    m.entities.push({ ...e, x: ex, y: yy });
  };
  place({ id: `${reg.id}-guide`, kind: 'npc', name: reg.id === 'prairie' ? 'Ranger Sol' : reg.id === 'timbers' ? 'Ranger Lark' : reg.id === 'creek' ? 'Reed' : 'Clerk Dot', avatar: pick(r, AVATARS), scenes: scenes(`${reg.id}-guide`).length ? scenes(`${reg.id}-guide`) : [{ run: [{ c: 'say', who: 'Ranger Lark', text: tipLine(reg, r) }] }], region: reg.id }, h - 6, -1);
  const names = TRAINER_NAMES[reg.id];
  // two wanderers with a word about the habitat
  [Math.round(h * 0.88), Math.round(h * 0.28)].forEach((yy, i) => place({ id: `${reg.id}-wander-${i}`, kind: 'npc', wander: 3, name: WANDERERS[reg.id][i].name, avatar: pick(r, AVATARS), scenes: scenes(`${reg.id}-wander-${i}`).length ? scenes(`${reg.id}-wander-${i}`) : [{ run: [{ c: 'say', who: WANDERERS[reg.id][i].name, text: WANDERERS[reg.id][i].line }] }], region: reg.id }, yy, i === 0 ? 1 : -1));
  [Math.round(h * 0.78), Math.round(h * 0.58), Math.round(h * 0.36)].forEach((yy, i) => {
    // the ranger nearest the entrance is a gentle opener: two plants at the bottom of the level range
    const party = (i === 0 ? [0, 1] : [0, 1, 2]).map(() => ({ speciesId: pick(r, reg.natives), level: i === 0 ? between(r, reg.levels[0], reg.levels[0] + 1) : between(r, reg.levels[0] + 1, reg.levels[1] + 1) }));
    const id = `${reg.id}-trainer-${i}`;
    place({ id, kind: 'trainer', name: names[i], avatar: pick(r, AVATARS), region: reg.id, scenes: [
      { when: { flag: `tr:${id}` }, run: [{ c: 'say', who: names[i], text: 'Good match!' }] },
      { run: [{ c: 'say', who: names[i], text: pick(r, TRAINER_LINES) }, { c: 'battle', name: names[i], foes: party, friendly: true, region: reg.id, trainerId: id, win: [{ c: 'set', flag: `tr:${id}` }], lose: [{ c: 'set', flag: `tr:${id}` }] }] },
    ] }, yy, i % 2 === 0 ? 1 : -1);
  });
  g[1][topX] = '=';
  m.entities.push({ id: `${reg.id}-boss`, kind: 'boss', name: reg.boss.name, avatar: 'tabby', x: topX, y: 1, region: reg.id, sprite: reg.boss.speciesId, scenes: scenes(`${reg.id}-boss`) });
  const hubExit = { prairie: { tx: 12, ty: 18, dir: 'up' as Dir }, timbers: { tx: 21, ty: 1, dir: 'down' as Dir }, creek: { tx: 22, ty: 10, dir: 'left' as Dir }, town: { tx: 1, ty: 10, dir: 'right' as Dir } }[reg.id];
  m.exits = [{ x: ENTRY_X, y: h - 1, to: 'seedhaven', tx: hubExit.tx, ty: hubExit.ty, dir: hubExit.dir }];
  m.onEnter = [{ id: `enter_${reg.id}`, run: SCENES[`enter_${reg.id}`]?.[0]?.run ?? [] }];
  m.tiles = rows(g);
  return { map: m, pathX, topX };
}

/** Story overlays: obstacles, chests, doors and extra characters placed relative to each habitat's path. */
function decorate(b: Built, id: RegionId): void {
  const { map: m, pathX, topX } = b;
  const g: G = m.tiles.map((r) => r.split(''));
  const h = m.h, w = m.w;
  const across = (y: number, c: string) => { g[y][pathX[y]] = c; g[y][pathX[y] + 1] = c; };
  const side = (y: number): -1 | 1 => (pathX[y] >= 6 ? -1 : 1);
  const sideChest = (y: number, withVines: boolean, id2: string) => {
    const s = side(y), base = s < 0 ? pathX[y] - 1 : pathX[y] + 2;
    const step = (n: number) => base + s * n;
    for (let n = 0; n < 3; n++) g[y][step(n)] = '.';
    if (withVines) { g[y][step(0)] = 'v'; g[y][step(1)] = 'v'; }
    g[y][step(2)] = 'C';
    m.interact.push({ x: step(2), y, scenes: scenes(id2) });
  };

  const rival = (rid: string, sid: string, y: number, vis: Cond) => { g[y][pathX[y] - 1] = '.'; m.entities.push(npc(sid, 'Bram Gale', 'shiba', pathX[y] - 1, y, vis)); void rid; };
  if (id === 'prairie') {
    // Everbloom checkpoint: a fence across the whole prairie, crew on the path
    const yc = Math.round(h * 0.68);
    for (let xx = 1; xx < w - 1; xx++) if (xx !== pathX[yc] && xx !== pathX[yc] + 1) g[yc][xx] = 'T';
    [0, 1].forEach((i) => m.entities.push({ id: `prairie-grunt-${i}`, kind: 'trainer', name: 'Everbloom Crew', avatar: i ? 'tabby' : 'fox', x: pathX[yc] + i, y: yc, region: 'prairie', crew: true, visible: { not: `tr:prairie-grunt-${i}` }, scenes: scenes(`prairie-grunt-${i}`) }));
    const sx = pathX[yc + 1] >= 4 ? pathX[yc + 1] - 2 : pathX[yc + 1] + 3;
    g[yc + 1][sx] = 'S'; m.interact.push({ x: sx, y: yc + 1, scenes: scenes('fence_sign') });
    // the Everbloom barn, on the far side of the path
    const by = 9, bx = pathX[by + 1] >= w / 2 ? 2 : w - 7;
    rect(g, bx, by, bx + 4, by + 2, 'H');
    const dx = bx + 2; g[by + 2][dx] = 'd';
    const py = by + 3, px0 = Math.min(dx, pathX[py]), px1 = Math.max(dx, pathX[py] + 1);
    for (let xx = px0; xx <= px1; xx++) g[py][xx] = '=';
    m.exits.push({ x: dx, y: by + 2, to: 'barn', tx: 7, ty: 10, dir: 'up' });
    barnDoor = { x: dx, y: py };
    // the King's thorn wall: a whole row of thorny vines, cut with a LEAF plant
    for (let xx = 1; xx < w - 1; xx++) g[THORN_ROW][xx] = 'v';
    const radio = (id: string, xs: number[], y: number, when: Cond, run: Cmd[]) => xs.forEach((x) => m.triggers.push({ id: `${id}_${x}`, x, y, when, run }));
    const allX = Array.from({ length: w - 2 }, (_, k) => k + 1);
    radio('thorn_radio', allX, THORN_ROW + 1, { not: 'thorn_seen' }, [
      { c: 'set', flag: 'thorn_seen' },
      { c: 'say', who: 'Pip (radio)', text: 'That thorn wall guards the Johnsongrass King.' },
      { c: 'say', who: 'Pip (radio)', text: 'Face it and press A. A LEAF plant can cut through.' },
    ]);
    radio('juniper_heal', allX, THORN_ROW - 1, { all: [{ not: 'juniper_heal' }, { not: 'ch1_boss' }] }, [
      { c: 'set', flag: 'juniper_heal' },
      { c: 'say', who: 'Juniper', text: 'Hey! Wait up. You look beat.' },
      { c: 'heal' },
      { c: 'say', who: 'Juniper', text: 'There. Team healed. The King is just ahead.' },
      { c: 'say', who: 'Juniper', text: 'Johnsongrass is LEAF type. ROOT moves hit it hard!' },
    ]);
    const side = bx < w / 2 ? 'west' : 'east';
    radio('sol_radio', [pathX[yc - 1] - 1, pathX[yc - 1], pathX[yc - 1] + 1, pathX[yc - 1] + 2].filter((x) => x > 0 && x < w - 1), yc - 1, { all: [{ not: 'sol_radio' }, { not: 'pump_off' }] }, [
      { c: 'set', flag: 'sol_radio' },
      { c: 'say', who: 'Ranger Sol (radio)', text: `Nice work at the fence! Their barn is up north, on the ${side} side.` },
      { c: 'say', who: 'Ranger Sol (radio)', text: 'Shut their feed valve and the Blight will weaken.' },
    ]);
    // ledges: one-way hops down
    const lr = rng(seedOf('ledges:prairie'));
    const okL = (xx: number, yy: number) => ['.', ','].includes(g[yy]?.[xx]) && ['.', ',', 'F'].includes(g[yy - 1]?.[xx]) && ['.', ',', 'F'].includes(g[yy + 1]?.[xx]) && Math.abs(xx - pathX[yy]) > 2 && Math.abs(xx - pathX[yy] - 1) > 2;
    let made = 0;
    for (let tries = 0; tries < 400 && made < 7; tries++) {
      const yy = between(lr, 4, h - 7), xx = between(lr, 2, w - 7), len = between(lr, 3, 5);
      if (Math.abs(yy - yc) < 3 || Math.abs(yy - by) < 5) continue;
      if (![...Array(len).keys()].every((k) => okL(xx + k, yy)) || !['.', ',', 'F', '='].includes(g[yy][xx - 1]) || !['.', ',', 'F', '='].includes(g[yy][xx + len])) continue;
      for (let k = 0; k < len; k++) g[yy][xx + k] = 'J';
      made++;
    }
    const ls = ENTRY_X - 3; g[h - 4][ls] = 'S'; m.interact.push({ x: ls, y: h - 4, scenes: scenes('ledge_sign') });
    rival('r1', 'rival_prairie', Math.round(h * 0.62), { all: [{ flag: 'prologue_done' }, { not: 'ch1_done' }] });
    across(Math.round(h * 0.5), 'b');
    sideChest(h - 11, true, 'chest_pouch');
  }
  if (id === 'timbers') {
    rival('r2', 'rival_timbers', Math.round(h * 0.4), { all: [{ flag: 'ch1_done' }, { not: 'ch2_done' }] });
    across(Math.round(h * 0.5), 'b'); across(Math.round(h * 0.72), 'v');
    m.entities = m.entities.filter((e) => e.kind !== 'boss');
    g[1][topX] = 'd'; g[2][topX] = '='; g[3][topX] = '=';
    m.exits.push({ x: topX, y: 1, to: 'hollow', tx: 8, ty: 12, dir: 'up' });
    rect(g, topX - 2, 0, topX - 1, 0, '#');
  }
  if (id === 'creek') {
    rival('r3', 'rival_creek', Math.round(h * 0.62), { all: [{ flag: 'ch2_done' }, { not: 'ch3_done' }] });
    const ry = Math.floor(h * 0.45);
    for (const yy of [ry, ry + 1]) across(yy, 'w');
    sideChest(h - 12, false, 'chest_creek');
    const jy = Math.round(h * 0.3);
    m.entities.push(npc('juniper_creek', 'Juniper', 'tabby', pathX[jy] - 1, jy, { all: [{ flag: 'ch2_done' }, { not: 'ch3_done' }] }));
    g[jy][pathX[jy] - 1] = '.';
  }
  if (id === 'town') {
    m.entities = m.entities.filter((e) => e.kind !== 'boss');
    for (const yy of [h - 12, Math.round(h * 0.45)]) { const left = pathX[yy] > 9; const x0 = left ? 2 : w - 6; if (x0 + 3 < w - 1) { rect(g, x0, yy, x0 + 3, yy + 1, 'H'); } }
    rect(g, topX - 1, 1, topX + 2, 2, 'H'); g[2][topX] = 'd';
    m.exits.push({ x: topX, y: 2, to: 'nursery', tx: 8, ty: 10, dir: 'up', when: { item: 'nurserykey' }, deny: [{ c: 'say', who: 'Door', text: 'Locked. Clerk Dot has the key.' }] });
  }
  m.tiles = g.map((r) => r.join(''));
  void w;
}

let barnDoor = { x: 1, y: 1 };

/** Everbloom's barn: a split hall (boulder or vines), crew on guard, Foreman Thorn by the feed valve. */
function barn(): GameMap {
  const g = rows2([
    'WWWWWWWWWWWWWW',
    'WkkfffUfffffkW',
    'WCffffffffffkW',
    'WffffffffffffW',
    'WWWWbWWWWvWWWW',
    'WffffffffffffW',
    'WfYYffffffYYfW',
    'WffffffffffffW',
    'WffffffffffffW',
    'WkkGGffffffkkW',
    'WffffffffffffW',
    'WWWWWWWdWWWWWW',
  ]);
  const m = blank('barn', 'Everbloom Barn', null, true, g);
  m.spawn = { x: 7, y: 10 };
  m.entities = [
    { id: 'barn-grunt-0', kind: 'trainer', name: 'Everbloom Crew', avatar: 'fox', x: 3, y: 7, crew: true, scenes: scenes('barn-grunt-0') },
    { id: 'barn-grunt-1', kind: 'trainer', name: 'Everbloom Crew', avatar: 'tabby', x: 10, y: 8, crew: true, scenes: scenes('barn-grunt-1') },
    { id: 'barn-foreman', kind: 'trainer', name: 'Foreman Thorn', avatar: 'panda', x: 9, y: 2, crew: true, scenes: scenes('barn-foreman') },
  ];
  m.exits = [{ x: 7, y: 11, to: 'prairie', tx: 1, ty: 1, dir: 'down' }];
  m.interact = [
    { x: 6, y: 1, scenes: scenes('pump') },
    { x: 1, y: 2, scenes: scenes('barn_chest') },
    { x: 12, y: 1, scenes: scenes('barn_crate') }, { x: 12, y: 2, scenes: scenes('barn_crate') },
    { x: 1, y: 9, scenes: scenes('barn_desk') },
  ];
  m.onEnter = [{ id: 'enter_barn', run: SCENES.enter_barn?.[0]?.run ?? [] }];
  return m;
}
const rows2 = (r: string[]): G => r.map((x) => x.split(''));

const NOTE_OF: Record<RegionId, number> = { prairie: 1, timbers: 2, creek: 3, town: 4 };

/** Scatters collectibles on open ground: dew, seed packs, a rare nectar and one journal page. */
function placePickups(m: GameMap, id: RegionId): void {
  const r = rng(seedOf(`pickups:${id}`));
  const ok = (x: number, y: number) => ['.', ',', 'F'].includes(m.tiles[y][x]);
  const open = (x: number, y: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => WALKABLE.has(m.tiles[y + dy]?.[x + dx] ?? '#')).length >= 3;
  const taken = new Set(m.entities.map((e) => `${e.x},${e.y}`));
  m.interact.forEach((i) => taken.add(`${i.x},${i.y}`));
  const near = (x: number, y: number) => [...taken].some((k) => { const [tx, ty] = k.split(',').map(Number); return Math.abs(tx - x) + Math.abs(ty - y) < 3; });
  const pick1 = (y0: number, y1: number): [number, number] | null => {
    for (let tries = 0; tries < 400; tries++) {
      const x = between(r, 2, m.w - 3), y = between(r, y0, y1);
      if (ok(x, y) && open(x, y) && !near(x, y)) { taken.add(`${x},${y}`); return [x, y]; }
    }
    return null;
  };
  const kinds: Pickup['kind'][] = ['dew', 'dew', 'dew', 'dew', 'dew', 'dew', 'seed', 'seed', 'nectar'];
  kinds.forEach((kind, i) => { const p = pick1(5, m.h - 6); if (p) m.pickups.push({ id: `${id}-p${i}`, x: p[0], y: p[1], kind, n: kind === 'dew' ? between(r, 15, 35) : 1 }); });
  const note = pick1(5, 14);
  if (note) m.pickups.push({ id: `note${NOTE_OF[id]}`, x: note[0], y: note[1], kind: 'lore', note: NOTE_OF[id] });
}

/**
 * Small authored clearings make detours worthwhile. They never replace a story
 * door, gate, ledge, trainer, trigger or obstacle on the main route.
 */
function discoveryTrails(b: Built, id: RegionId): void {
  const { map: m, pathX } = b;
  const g: G = m.tiles.map((r) => r.split(''));
  const occupied = new Set([
    ...m.entities, ...m.interact, ...m.exits, ...m.triggers,
  ].map((q) => `${q.x},${q.y}`));
  const reserved = new Set<string>();
  const precious = new Set(['T', 'H', 'U', 'X', 'W', 'C', 'd', 'E', 'P', 'S', 'v', 'b', 'w', 'J', '~']);

  const pocket = (preferred: number, radius: number): { x: number; y: number; side: number } | null => {
    const offsets = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5];
    for (const dy of offsets) {
      const y = preferred + dy;
      if (y < 7 || y > m.h - 5) continue;
      const px = pathX[y];
      for (const side of px >= m.w / 2 ? [-1, 1] : [1, -1]) {
        const x = px + (side < 0 ? -radius - 3 : radius + 4);
        if (x - radius < 1 || x + radius >= m.w - 1) continue;
        const cells: [number, number][] = [];
        for (let yy = y - 2; yy <= y + 2; yy++) for (let xx = x - radius; xx <= x + radius; xx++) cells.push([xx, yy]);
        for (let xx = Math.min(x, px); xx <= Math.max(x, px + 1); xx++) cells.push([xx, y]);
        if (cells.some(([xx, yy]) => occupied.has(`${xx},${yy}`) || reserved.has(`${xx},${yy}`) || precious.has(g[yy][xx]))) continue;
        for (const [xx, yy] of cells) { g[yy][xx] = '.'; reserved.add(`${xx},${yy}`); }
        for (let xx = Math.min(x, px); xx <= Math.max(x, px + 1); xx++) g[y][xx] = '=';
        return { x, y, side };
      }
    }
    return null;
  };
  const prop = (x: number, y: number, tile: string, list: Scene[]) => {
    g[y][x] = tile; m.interact.push({ x, y, scenes: list }); occupied.add(`${x},${y}`);
  };
  const sign = (x: number, y: number, title: string, text: string) => prop(x, y, 'S', [{ run: [{ c: 'say', who: title, text }] }]);
  const trailSign = (p: { x: number; y: number; side: number }, title: string, text: string) => {
    const y = p.y + 1, x = pathX[y] + (p.side < 0 ? -1 : 2);
    if (!occupied.has(`${x},${y}`) && !precious.has(g[y][x])) sign(x, y, title, text);
  };

  const lm = TRAIL_LANDMARKS[id];
  const clearing = pocket(lm.y, 2);
  if (clearing) {
    const { x, y } = clearing;
    for (let yy = y - 2; yy <= y + 2; yy++) for (let xx = x - 2; xx <= x + 2; xx++) g[yy][xx] = lm.floor;
    g[y][x] = '=';
    m.entities.push(npc(lm.npc, lm.person, lm.avatar, x - 1, y));
    occupied.add(`${x - 1},${y}`);
    for (const p of lm.props) prop(x + p.dx, y + p.dy, p.tile, scenes(p.scene));
    sign(x + 2, y + 2, lm.name, `A quiet trail leads here. Talk to ${lm.person} and inspect the nearby objects.`);
    g[y - 2][x - 2] = id === 'town' ? 'N' : id === 'creek' ? 'O' : 'F';
    g[y + 2][x - 2] = id === 'timbers' ? 'R' : 'F';
    trailSign(clearing, lm.name, `Side trail ${clearing.side < 0 ? 'west' : 'east'}: ${lm.name}. Someone needs a hand.`);
  }

  const camp = pocket(16, 1);
  if (camp) {
    const { x, y } = camp;
    prop(x, y - 1, 'Z', [{ run: [
      { c: 'say', who: 'Trail camp', text: 'A warm fire. Your companions settle in beside you.' },
      { c: 'heal' },
      { c: 'say', who: 'Trail camp', text: 'Everyone is rested. Take a breath, then choose your next trail.' },
    ] }]);
    sign(x + 1, y + 1, 'Ranger camp', 'Rest at the fire to heal. Nearby side paths hide caches and friendly trials.');
    trailSign(camp, 'Rest stop', `A ranger camp lies ${camp.side < 0 ? 'west' : 'east'}. Rest at the fire to heal your companions.`);
  }

  const trial = pocket(10, 1);
  if (trial) {
    const { x, y } = trial, spec = TRAIL_TRIALS[id], flag = `trail_trial:${id}`;
    const level = REGIONS[id].levels[1] + 1;
    g[y - 1][x - 1] = 'F'; g[y - 1][x + 1] = 'F';
    m.entities.push({ id: `trail-trial-${id}`, kind: 'npc', name: spec.name, avatar: 'rabbit', x, y: y - 1, scenes: [
      { when: { flag }, run: [{ c: 'say', who: spec.name, text: 'You earned this trail badge. Keep growing, seed-keeper.' }] },
      { run: [
        { c: 'say', who: spec.name, text: spec.tip },
        { c: 'choice', prompt: 'Try the friendly trail challenge?', options: [
          { label: 'Let us try', then: [
            { c: 'heal' },
            { c: 'battle', name: spec.name, friendly: true, trainerId: `trail:${id}`, foes: spec.species.map((speciesId) => ({ speciesId, level })), win: [
              { c: 'set', flag }, { c: 'dew', n: 90 + REGION_ORDER.indexOf(id) * 40 }, { c: 'give', item: 'nectar' },
              { c: 'say', who: spec.name, text: 'That was teamwork. Your trail badge is earned.' },
            ], lose: [{ c: 'say', who: spec.name, text: 'No harm done. Change your lead plant and try again.' }] },
            { c: 'heal' },
          ] },
          { label: 'Another time', then: [{ c: 'say', who: spec.name, text: 'I will be here. Your team will be healed before the match.' }] },
        ] },
      ] },
    ] });
    occupied.add(`${x},${y - 1}`);
    sign(x + 1, y + 1, 'Optional trial', 'A friendly match with a healed team. Win for dew, nectar and a trail badge.');
    trailSign(trial, 'Trail challenge', `A friendly trial lies ${trial.side < 0 ? 'west' : 'east'}. Your team is healed first. No need to rush.`);
  }

  // Short crumbs near the route encourage exploring between the larger scenes.
  for (const [i, preferred] of [35, 22, 7].entries()) {
    const cache = pocket(preferred, 1);
    if (!cache) continue;
    const { x, y } = cache, flag = `trail_cache:${id}:${i}`;
    prop(x, y - 1, 'C', [
      { when: { flag }, run: [{ c: 'say', who: 'Ranger cache', text: 'Only a thank-you note remains. Leave the box for the next ranger.' }] },
      { run: [
        { c: 'say', who: 'Ranger cache', text: ['Found it! A hand-painted leaf marks a supply box.', 'A field pack tucked between the roots. Someone planned ahead.', 'The trail ends at a little box wrapped in a faded ranger scarf.'][i] },
        { c: 'set', flag }, { c: 'open' },
        { c: 'give', item: i === 2 ? 'nectar' : 'seed', n: i === 1 ? 2 : 1 },
      ] },
    ]);
    g[y + 1][x] = 'F';
  }
  m.tiles = rows(g);
}

const builtAll = Object.fromEntries(REGION_ORDER.map((rid) => { const b = region(REGIONS[rid]); decorate(b, rid); discoveryTrails(b, rid); placePickups(b.map, rid); return [rid, b]; })) as Record<RegionId, Built>;
const builtRegions = Object.fromEntries(REGION_ORDER.map((rid) => [rid, builtAll[rid].map])) as Record<RegionId, GameMap>;

export const MAPS: Record<string, GameMap> = { barn: barn(), seedhaven: hub(), hall: hall(), library: library(), hollow: hollow(), nursery: nursery(), vault: vault(), ...builtRegions };
// the cave and the nursery return to the clearing outside their doors
MAPS.hollow.exits[0] = { ...MAPS.hollow.exits[0], tx: builtAll.timbers.topX, ty: 3 };
MAPS.nursery.exits[0] = { ...MAPS.nursery.exits[0], tx: builtAll.town.topX, ty: 3 };
MAPS.barn.exits[0] = { ...MAPS.barn.exits[0], tx: barnDoor.x, ty: barnDoor.y };

// ---------------------------------------------------------------- lookups

export const DELTA: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const tileKey = (map: string, x: number, y: number) => `${map}:${x},${y}`;

/** The tile as it currently looks: opened obstacles and chests change. */
export function tileAt(m: GameMap, x: number, y: number, opened: ReadonlySet<string>): string {
  if (x < 0 || y < 0 || x >= m.w || y >= m.h) return '#';
  const t = m.tiles[y][x];
  if (!opened.has(tileKey(m.id, x, y))) return t;
  if (t === 'C') return 'c';
  if (t === 'X') return 'd';
  if (t === 'w') return '=';
  if (t === 'v' || t === 'b') return m.indoor ? 'f' : '.';
  return t;
}
export const walkable = (m: GameMap, x: number, y: number, opened: ReadonlySet<string>) => WALKABLE.has(tileAt(m, x, y, opened));
export const visibleEntities = (m: GameMap, show: (c?: Cond) => boolean) => m.entities.filter((e) => show(e.visible));
export const entityAt = (m: GameMap, x: number, y: number, show: (c?: Cond) => boolean) => visibleEntities(m, show).find((e) => e.x === x && e.y === y);
export const exitAt = (m: GameMap, x: number, y: number) => m.exits.find((e) => e.x === x && e.y === y);
export const interactAt = (m: GameMap, x: number, y: number) => m.interact.find((i) => i.x === x && i.y === y);
export const pickupAt = (m: GameMap, x: number, y: number) => m.pickups.find((p) => p.x === x && p.y === y);

export const NONE: ReadonlySet<string> = new Set<string>();

/** A trainer with a clear straight line to (x, y) within `range` tiles, not yet beaten. They spot you and call you over. */
export function spotter(m: GameMap, x: number, y: number, opened: ReadonlySet<string>, show: (c?: Cond) => boolean, beaten: (id: string) => boolean, range = 4): Entity | undefined {
  const vis = visibleEntities(m, show);
  return vis.find((e) => {
    if (e.kind !== 'trainer' || beaten(e.id) || (e.x !== x && e.y !== y)) return false;
    const d = Math.abs(e.x - x) + Math.abs(e.y - y);
    if (d === 0 || d > range) return false;
    const sx = Math.sign(x - e.x), sy = Math.sign(y - e.y);
    for (let k = 1; k < d; k++) { const tx = e.x + sx * k, ty = e.y + sy * k; if (!walkable(m, tx, ty, opened) || vis.some((o) => o.x === tx && o.y === ty)) return false; }
    return true;
  });
}
