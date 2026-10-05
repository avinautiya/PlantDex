import { SPECIES } from '../dex/species';
import { REGIONS, REGION_ORDER, type Region } from './encounter';
import { between, pick, rng, seedOf, type Rng } from './rng';
import type { Cond, Cmd } from './script';
import { SCENES } from './story';
import type { Dir, RegionId, Type } from './types';

/**
 * Tiles
 *  outdoors: . grass  , tall grass  = path  F flowers  E exit  # tree  ~ water  R rock  H building  S sign  D greenhouse door
 *  doors:    d walk-through door      X sealed vault door
 *  indoors:  f floor  r rug  W wall  k shelf  P pedestal
 *  props:    C chest (closed)  c chest (open)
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
};
export type Exit = { x: number; y: number; to: string; tx: number; ty: number; dir: Dir; when?: Cond; deny?: Cmd[] };
export type Interact = { x: number; y: number; scenes: Scene[] };
export type Trigger = { id: string; x: number; y: number; when?: Cond; run: Cmd[] };
export type OnEnter = { id: string; when?: Cond; run: Cmd[] };
export type GameMap = {
  id: string; name: string; region: RegionId | null; indoor: boolean; w: number; h: number; tiles: string[];
  entities: Entity[]; exits: Exit[]; interact: Interact[]; triggers: Trigger[]; onEnter: OnEnter[]; spawn: { x: number; y: number };
};

// ---------------------------------------------------------------- grid helpers

type G = string[][];
const grid = (w: number, h: number, fill: string): G => Array.from({ length: h }, () => Array<string>(w).fill(fill));
const rect = (g: G, x0: number, y0: number, x1: number, y1: number, c: string) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (g[y]?.[x] !== undefined) g[y][x] = c; };
const border = (g: G, c: string) => { const h = g.length, w = g[0].length; rect(g, 0, 0, w - 1, 0, c); rect(g, 0, h - 1, w - 1, h - 1, c); rect(g, 0, 0, 0, h - 1, c); rect(g, w - 1, 0, w - 1, h - 1, c); };
const rows = (g: G) => g.map((r) => r.join(''));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const scenes = (id: string): Scene[] => SCENES[id] ?? [];

function blank(id: string, name: string, region: RegionId | null, indoor: boolean, g: G): GameMap {
  return { id, name, region, indoor, w: g[0].length, h: g.length, tiles: rows(g), entities: [], exits: [], interact: [], triggers: [], onEnter: [], spawn: { x: 1, y: 1 } };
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
  g[19][12] = 'E'; g[0][21] = 'E'; g[10][23] = 'E'; g[10][0] = 'E';
  const m = blank('seedhaven', 'Seedhaven', null, false, g);
  m.spawn = { x: 12, y: 12 };
  m.entities = [
    npc('pip', 'Pip', 'rabbit', 11, 7),
    npc('dewey', 'Dewey', 'shiba', 14, 9),
    npc('villager1', 'Neighbor Wren', 'otter', 8, 9),
    npc('villager2', 'Neighbor Ash', 'tabby', 16, 11),
  ];
  m.exits = [
    { x: 12, y: 4, to: 'hall', tx: 6, ty: 8, dir: 'up' },
    { x: 18, y: 3, to: 'library', tx: 6, ty: 7, dir: 'up' },
    { x: 12, y: 19, to: 'prairie', tx: 10, ty: 24, dir: 'up', when: { flag: 'prologue_done' }, deny: [{ c: 'say', who: 'Gate', text: 'Talk to Elder Moss first.' }] },
    { x: 21, y: 0, to: 'timbers', tx: 10, ty: 24, dir: 'up', when: { flag: 'ch1_done' }, deny: [{ c: 'say', who: 'Gate', text: 'Overgrown with Blight. Finish the prairie first.' }] },
    { x: 23, y: 10, to: 'creek', tx: 10, ty: 24, dir: 'up', when: { flag: 'ch2_done' }, deny: [{ c: 'say', who: 'Gate', text: 'Overgrown with Blight. Finish the timbers first.' }] },
    { x: 0, y: 10, to: 'town', tx: 10, ty: 24, dir: 'up', when: { flag: 'ch3_done' }, deny: [{ c: 'say', who: 'Gate', text: 'Overgrown with Blight. Finish Creek Bottom first.' }] },
  ];
  m.interact = [{ x: 5, y: 3, scenes: scenes('greenhouse') }, { x: 13, y: 6, scenes: scenes('sign_hub') }];
  return m;
}

// ---------------------------------------------------------------- interiors

function hall(): GameMap {
  const g = grid(12, 10, 'f');
  border(g, 'W'); rect(g, 5, 2, 6, 8, 'r'); rect(g, 1, 1, 2, 1, 'k'); rect(g, 9, 1, 10, 1, 'k');
  g[0][6] = 'X'; g[9][6] = 'd';
  const m = blank('hall', "Elder's Hall", null, true, g);
  m.spawn = { x: 6, y: 8 };
  m.entities = [npc('elder', 'Elder Moss', 'panda', 4, 3)];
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
  const m = blank('library', 'Seed Library', null, true, g);
  m.spawn = { x: 6, y: 7 };
  m.entities = [npc('fern', 'Librarian Fern', 'otter', 4, 3)];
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
  const m = blank('nursery', 'Everbloom Nursery', 'town', true, g);
  m.spawn = { x: 8, y: 10 };
  m.entities = [
    npc('mayor', 'Mayor Bright', 'shiba', 5, 6, { not: 'nursery_done' }),
    npc('mayor2', 'Mayor Bright', 'shiba', 5, 6, { flag: 'nursery_done' }),
    npc('juniper_nursery', 'Juniper', 'tabby', 10, 6, { flag: 'ch3_done' }),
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
    { id: 'heart', kind: 'boss', name: 'The Blight Heart', avatar: 'tabby', x: 10, y: 2, sprite: 'tallow', scenes: scenes('heart'), visible: { not: 'heart_down' } },
  ];
  m.exits = [{ x: 10, y: 27, to: 'hall', tx: 6, ty: 1, dir: 'down' }];
  m.interact = [
    { x: 7, y: 8, scenes: scenes('ped1') }, { x: 9, y: 8, scenes: scenes('ped2') }, { x: 12, y: 8, scenes: scenes('ped3') }, { x: 14, y: 8, scenes: scenes('ped4') },
    { x: 19, y: 12, scenes: scenes('chest_vault') },
    { x: 10, y: 6, scenes: scenes('altar_door') }, { x: 11, y: 6, scenes: scenes('altar_door') },
  ];
  m.onEnter = [{ id: 'vault_enter', when: { not: 'vault_seen' }, run: SCENES.vault_enter?.[0]?.run ?? [] }];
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
const TRAINER_NAMES: Record<RegionId, string[]> = { prairie: ['Ranger Sol Jr.', 'Ranger Dune'], timbers: ['Ranger Birch Jr.', 'Ranger Fern Jr.'], creek: ['Ranger Reed Jr.', 'Ranger Brook'], town: ['Ranger Lane', 'Ranger Ivy'] };
const TRAINER_LINES = ['Spar with me?', 'Friendly match!', 'Show me your team!'];

function tipLine(reg: Region, r: Rng): string {
  const id = pick(r, reg.natives);
  const sp = SPECIES.find((x) => x.id === id)!;
  return `${sp.common}: ${pick(r, sp.marks)}.`;
}

type Built = { map: GameMap; pathX: number[]; topX: number };

function region(reg: Region): Built {
  const w = 20, h = 26;
  const r = rng(seedOf(`map:${reg.id}`));
  const b = BIOME[reg.id];
  const g = grid(w, h, '.');
  border(g, '#');
  g[h - 1][10] = 'E';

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
  for (let yy = h - 5; yy <= h - 2; yy++) for (let xx = 6; xx <= 14; xx++) if (g[yy][xx] === '#' || g[yy][xx] === 'R') g[yy][xx] = '.';

  const m = blank(reg.id, reg.title, reg.id, false, g);
  m.spawn = { x: 10, y: h - 3 };
  const place = (e: Omit<Entity, 'x' | 'y'>, yy: number, side: -1 | 1) => {
    const ex = side < 0 ? pathX[yy] - 1 : pathX[yy] + 2;
    g[yy][ex] = '.';
    m.entities.push({ ...e, x: ex, y: yy });
  };
  place({ id: `${reg.id}-guide`, kind: 'npc', name: reg.id === 'prairie' ? 'Ranger Sol' : reg.id === 'timbers' ? 'Ranger Lark' : reg.id === 'creek' ? 'Reed' : 'Clerk Dot', avatar: pick(r, AVATARS), scenes: scenes(`${reg.id}-guide`).length ? scenes(`${reg.id}-guide`) : [{ run: [{ c: 'say', who: 'Ranger Lark', text: tipLine(reg, r) }] }], region: reg.id }, h - 6, -1);
  const names = TRAINER_NAMES[reg.id];
  [Math.round(h * 0.62), Math.round(h * 0.38)].forEach((yy, i) => {
    const party = [0, 1, 2].map(() => ({ speciesId: pick(r, reg.natives), level: between(r, reg.levels[0] + 1, reg.levels[1] + 1) }));
    const id = `${reg.id}-trainer-${i}`;
    place({ id, kind: 'trainer', name: names[i], avatar: pick(r, AVATARS), region: reg.id, scenes: [
      { when: { flag: `tr:${id}` }, run: [{ c: 'say', who: names[i], text: 'Good match!' }] },
      { run: [{ c: 'say', who: names[i], text: pick(r, TRAINER_LINES) }, { c: 'battle', name: names[i], foes: party, friendly: true, region: reg.id, trainerId: id, win: [{ c: 'set', flag: `tr:${id}` }], lose: [{ c: 'set', flag: `tr:${id}` }] }] },
    ] }, yy, i % 2 === 0 ? 1 : -1);
  });
  g[1][topX] = '=';
  m.entities.push({ id: `${reg.id}-boss`, kind: 'boss', name: reg.boss.name, avatar: 'tabby', x: topX, y: 1, region: reg.id, sprite: reg.boss.speciesId, scenes: scenes(`${reg.id}-boss`) });
  const hubExit = { prairie: { tx: 12, ty: 18, dir: 'up' as Dir }, timbers: { tx: 21, ty: 1, dir: 'down' as Dir }, creek: { tx: 22, ty: 10, dir: 'left' as Dir }, town: { tx: 1, ty: 10, dir: 'right' as Dir } }[reg.id];
  m.exits = [{ x: 10, y: h - 1, to: 'seedhaven', tx: hubExit.tx, ty: hubExit.ty, dir: hubExit.dir }];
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

  if (id === 'prairie') {
    across(Math.round(h * 0.5), 'b');
    sideChest(h - 9, true, 'chest_pouch');
  }
  if (id === 'timbers') {
    across(Math.round(h * 0.5), 'b'); across(Math.round(h * 0.72), 'v');
    m.entities = m.entities.filter((e) => e.kind !== 'boss');
    g[1][topX] = 'd'; g[2][topX] = '='; g[3][topX] = '=';
    m.exits.push({ x: topX, y: 1, to: 'hollow', tx: 8, ty: 12, dir: 'up' });
    rect(g, topX - 2, 0, topX - 1, 0, '#');
  }
  if (id === 'creek') {
    const ry = Math.floor(h * 0.45);
    for (const yy of [ry, ry + 1]) across(yy, 'w');
    sideChest(h - 8, false, 'chest_creek');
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

const builtAll = Object.fromEntries(REGION_ORDER.map((rid) => { const b = region(REGIONS[rid]); decorate(b, rid); return [rid, b]; })) as Record<RegionId, Built>;
const builtRegions = Object.fromEntries(REGION_ORDER.map((rid) => [rid, builtAll[rid].map])) as Record<RegionId, GameMap>;

export const MAPS: Record<string, GameMap> = { seedhaven: hub(), hall: hall(), library: library(), hollow: hollow(), nursery: nursery(), vault: vault(), ...builtRegions };
// the cave and the nursery return to the clearing outside their doors
MAPS.hollow.exits[0] = { ...MAPS.hollow.exits[0], tx: builtAll.timbers.topX, ty: 3 };
MAPS.nursery.exits[0] = { ...MAPS.nursery.exits[0], tx: builtAll.town.topX, ty: 3 };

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

export const NONE: ReadonlySet<string> = new Set<string>();
