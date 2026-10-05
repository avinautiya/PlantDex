import { memo, useMemo } from 'react';
import Svg, { Defs, G, Rect, Use } from 'react-native-svg';
import { crispSvg } from '../../design/pixel';
import { SPRITE_SIZE, spriteGrid } from '../dex/sprites';
import { tileAt, type GameMap } from './maps';

/** One tile = 12x12 art pixels of 3px, so avatar sheets (36px frames) line up 1:1. */
export const TILE = 36;
const A = 3;

const hash = (x: number, y: number, s = 0) => { let h = Math.imul(x + 374761393, 668265263) ^ Math.imul(y + 1274126177, 2246822519) ^ Math.imul(s + 97, 3266489917); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
type R = { x: number; y: number; w: number; h: number; fill: string };
const C = { grass: '#9ED66B', tuft: '#6FB354', tall: '#5FA847', tallD: '#3E8A3A', tallL: '#9BE06E', path: '#D9A86A', pathD: '#B98749', pathL: '#E8BE84', water: '#58B4E0', waterD: '#3F9BD0', waterL: '#B8EAF8', plank: '#A3622F', plankD: '#6E421E', roof: '#C0613A', roofD: '#9A4A2C', wall: '#EAD9A8', wallD: '#C9B57E', glass: '#6EC4E8', door: '#7A4B2A', gold: '#F5B83D', wood: '#7A4B2A', board: '#C98F4E', rock: '#9A97A8', rockL: '#C4C2D0', rockD: '#6C6A7C', floor: '#C9A16B', floorD: '#A98350', stone: '#6B6A7C', stoneD: '#4B4A5C', stoneL: '#8A889C', rug: '#B5483B', rugG: '#F0C75E', vine: '#3F8A3A', vineD: '#2A6A3E', vineL: '#7ED070', pad: '#4F9E4F', lily: '#F5A0C0', glow: '#7BE0A0' };
const FLOWER = ['#FF8FB1', '#FFE066', '#FFFFFF', '#B79CFF', '#FF9A5B'];

function gridRects(grid: (string | null)[][], ox: number, oy: number): R[] {
  const out: R[] = [];
  grid.forEach((row, y) => { let x = 0; while (x < row.length) { const c = row[x]; if (!c) { x++; continue; } let e = x + 1; while (e < row.length && row[e] === c) e++; out.push({ x: ox + x * A, y: oy + y * A, w: (e - x) * A, h: A, fill: c }); x = e; } });
  return out;
}
const ROCK_ART = ['............', '............', '....RRRR....', '...RLLRRR...', '..RLLRRRRD..', '.RLRRRRRRRD.', '.RRRRRRRRDD.', '..DDDDDDDD..', '............', '............', '............', '............'];
const rockGrid = ROCK_ART.map((r) => [...r].map((c) => (c === 'R' ? C.rock : c === 'L' ? C.rockL : c === 'D' ? C.rockD : null)));
const SIGN_ART = ['............', '............', '..BBBBBBBB..', '..BwwwwwwB..', '..BwBBBBwB..', '..BBBBBBBB..', '.....WW.....', '.....WW.....', '.....WW.....', '............', '............', '............'];
const signGrid = SIGN_ART.map((r) => [...r].map((c) => (c === 'B' ? C.board : c === 'w' ? '#E8CFA0' : c === 'W' ? C.wood : null)));
const CHEST_ART = ['............', '............', '............', '..BBBBBBBB..', '.BbbbbbbbbB.', '.BbbbbbbbbB.', '.BBBBGGBBBB.', '.BbbbGGbbbB.', '.BbbbbbbbbB.', '.BBBBBBBBBB.', '............', '............'];
const chestGrid = CHEST_ART.map((r) => [...r].map((c) => (c === 'B' ? '#5E3519' : c === 'b' ? '#A3622F' : c === 'G' ? '#F5B83D' : null)));
const CHEST_OPEN = ['............', '............', '.BBBBBBBBBB.', '.BbbbbbbbbB.', '.BBBBBBBBBB.', '............', '.BBBBBBBBBB.', '.BdddddddB..', '.BdddddddBB.', '.BbbbbbbbbB.', '.BBBBBBBBBB.', '............'];
const chestOpenGrid = CHEST_OPEN.map((r) => [...r].map((c) => (c === 'B' ? '#5E3519' : c === 'b' ? '#A3622F' : c === 'd' ? '#2A1A0C' : null)));
const BOULDER = ['............', '...RRRRRR...', '..RLLLRRRR..', '.RLLRRRRRRD.', '.RLRRRRRRRD.', '.RRRRRRRRDD.', '.RRRRRRRDDD.', '..RRDDDDDD..', '...DDDDDD...', '............', '............', '............'];
const boulderGrid = BOULDER.map((r) => [...r].map((c) => (c === 'R' ? C.rock : c === 'L' ? C.rockL : c === 'D' ? C.rockD : null)));
const PEDESTAL = ['............', '....gggg....', '...gGGGGg...', '....gggg....', '...SSSSSS...', '...SssssS...', '....SssS....', '....SssS....', '...SSSSSS...', '..SSSSSSSS..', '............', '............'];
const pedestalGrid = PEDESTAL.map((r) => [...r].map((c) => (c === 'g' ? '#B8F0CC' : c === 'G' ? C.glow : c === 'S' ? C.stoneL : c === 's' ? C.stone : null)));
const grid = (art: string[], pal: Record<string, string>) => art.map((r) => [...r].map((c) => pal[c] ?? null));
const BUSH = grid(['............', '............', '....GGGG....', '..GGgGGGGG..', '.GGGGGgGGGD.', '.GgGGGGGpGD.', '.GGGGpGGGGD.', '..DDGGGGDD..', '...DDDDDD...', '............', '............', '............'], { G: '#4C9A4A', g: '#7ED070', D: '#2E6E3A', p: '#E86A8A' });
const LOG = grid(['............', '............', '............', '............', '..dDDDDDDd..', '.dBbbbbbbBd.', '.dBbBbbbbBd.', '.dBbbbbbbBd.', '..dBBBBBBd..', '............', '............', '............'], { D: '#7A4B2A', B: '#5E3519', b: '#A3622F', d: '#C98F4E' });
const FIRE = grid(['............', '............', '.....oo.....', '....oyyo....', '....oyyo....', '...ooyyoo...', '...oooooo...', '.RRRRRRRRRR.', '.RrWWWWWWrR.', '..RRRRRRRR..', '............', '............'], { o: '#F58A3D', y: '#FFE066', R: '#6C6A7C', r: '#9A97A8', W: '#5E3519' });
const LAMP = grid(['............', '.....LL.....', '....LyyL....', '....LyyL....', '....LLLL....', '.....PP.....', '.....PP.....', '.....PP.....', '.....PP.....', '....PPPP....', '............', '............'], { L: '#3A3A4A', y: '#FFE066', P: '#4B4A5C' });
const FOUNT = grid(['............', '.....ww.....', '....wWWw....', '.....SS.....', '.....SS.....', '.SSSSSSSSSS.', 'SsbbbbbbbbsS', 'SsbWbbbbWbsS', '.SsbbbbbbsS.', '..SSSSSSSS..', '............', '............'], { S: '#8A889C', s: '#6C6A7C', b: '#58B4E0', W: '#B8EAF8', w: '#B8EAF8' });
const HAY = grid(['............', '............', '............', '..YYYYYYYY..', '.YyYYYYYyYY.', '.YYYyYYYYYy.', '.YyYYYYyYYY.', '.YYYYYYYYyY.', '.yyyyyyyyyy.', '............', '............', '............'], { Y: '#E8C65A', y: '#B98B33' });
const DEW = grid(['............', '............', '.....bb.....', '....bBBb....', '...bBwBBb...', '...bBBBBb...', '...bBBBBb...', '....bBBb....', '.....bb.....', '............', '............', '............'], { b: '#2F7FB5', B: '#6EC4E8', w: '#FFFFFF' });
const SEEDP = grid(['............', '............', '....GG......', '...GGGG.....', '..bbbbbb....', '.bBBBBBBb...', '.bBgBBgBb...', '.bBBBBBBb...', '..bbbbbb....', '............', '............', '............'], { G: '#4FA85A', b: '#5E3519', B: '#C98F4E', g: '#F5B83D' });
const NECT = grid(['............', '.....pp.....', '....pPPp....', '...pPwwPp...', '..pPwYYwPp..', '..pPwYYwPp..', '...pPwwPp...', '....pPPp....', '.....pp.....', '............', '............', '............'], { p: '#B5487A', P: '#FF8FB1', w: '#FFFFFF', Y: '#F5B83D' });
const NOTE = grid(['............', '............', '..BBBBBBB...', '..BwwwwwBB..', '..BwkkkwBw..', '..BwwwwwBB..', '..BwkkkkwB..', '..BwwwwwwB..', '..BwkkkwwB..', '..BBBBBBBB..', '............', '............'], { B: '#8C6A3F', w: '#F4E8C4', k: '#7A5A30' });
const POT = grid(['............', '...G..G.....', '..GgG.GgG...', '...GGGG.g...', '..g.GG.GG...', '....GG......', '..TTTTTTT...', '..TttttTT...', '...TttTT....', '...TTTTT....', '............', '............'], { G: '#3F8A4F', g: '#7ED070', T: '#B5563A', t: '#D9774F' });
const PICK_ART = { dew: DEW, seed: SEEDP, nectar: NECT, lore: NOTE };
const TREE_PAL = { L: '#3F8A4F', D: '#2A6A3E', S: '#6DB36A' };
const DRY_PAL = { L: '#9A9A52', D: '#6E6A3A', S: '#B8AE6A' };
const PINE_PAL = { L: '#3C7A4E', D: '#265B3A', S: '#7A9CC2' };

/** How a habitat looks: its own ground colours, faded while Blight holds it, lush once it is restored. */
export type Mood = 'blight' | 'normal' | 'bloom';
type Pal = typeof C;
const REGION_PAL: Record<string, Partial<Pal>> = {
  prairie: { grass: '#B4D670', tuft: '#8DB352', tall: '#86A847', tallD: '#5E8A36', tallL: '#D6E68A' },
  timbers: { grass: '#86C062', tuft: '#5E9A4A', tall: '#4F9247', tallD: '#2F6A3A', tallL: '#8FD06E' },
  creek: { grass: '#8FD08A', tuft: '#5FA870', tall: '#4FA068', tallD: '#2F7A50', tallL: '#9BE0A0' },
  town: { grass: '#A6D27A', tuft: '#7FAE5A', tall: '#6FA050', tallD: '#4A7A3A', tallL: '#B5E080' },
};
const BLIGHTED: Partial<Pal> = { grass: '#C2C27E', tuft: '#9A9A5E', tall: '#A0A05A', tallD: '#76763E', tallL: '#D6CF8A', water: '#7FA8A8', waterD: '#5E8888' };
const BLOOM_FLOWERS = ['#4F6FD2', '#FF8FB1', '#FFE066', '#FFFFFF', '#DD3F2A'];
export function paletteFor(region: string | null, mood: Mood): Pal {
  const base = { ...C, ...(region ? REGION_PAL[region] ?? {} : {}) };
  return mood === 'blight' ? { ...base, ...BLIGHTED } : mood === 'bloom' ? { ...base, grass: '#96E070', tuft: '#5FB850' } : base;
}

const PRIM = (id: string, rects: R[]) => rects.map((r, i) => <Rect key={`${id}${i}`} x={r.x} y={r.y} width={r.w} height={r.h} fill={r.fill} />);

/** Everything except trees, rocks and signs (those are reusable symbols). */
function tileRects(map: GameMap, opened: ReadonlySet<string>, mood: Mood): R[] {
  const C = paletteFor(map.region, mood);
  const out: R[] = [];
  const at = (x: number, y: number) => tileAt(map, x, y, opened);
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
    const t = at(x, y), ox = x * TILE, oy = y * TILE;
    const base = (fill: string) => out.push({ x: ox, y: oy, w: TILE, h: TILE, fill });
    const floorLines = () => { for (let k = 0; k < 3; k++) out.push({ x: ox, y: oy + 11 + k * 12, w: TILE, h: 2, fill: C.floorD }); };
    switch (t) {
      case '.': case '#': case 'R': case 'S':
        if (t === '.' && mood === 'bloom' && hash(x, y, 9) < 0.22) { for (let k = 0; k < 2; k++) out.push({ x: ox + 6 + Math.floor(hash(x, y, k + 30) * 7) * 3, y: oy + 6 + Math.floor(hash(x, y, k + 40) * 7) * 3, w: 6, h: 6, fill: BLOOM_FLOWERS[Math.floor(hash(x, y, k + 50) * BLOOM_FLOWERS.length)] }); }
        if (t === '.' && mood === 'blight' && hash(x, y, 9) < 0.1) out.push({ x: ox + 6, y: oy + 12, w: 21, h: 12, fill: '#A89F68' }, { x: ox + 12, y: oy + 9, w: 9, h: 3, fill: '#8C845A' });
        if (hash(x, y) < 0.14) out.push({ x: ox + 9, y: oy + 18, w: 3, h: 6, fill: C.tuft }, { x: ox + 12, y: oy + 15, w: 3, h: 9, fill: C.tuft });
        break;
      case 'f': case 'C': case 'c': floorLines(); if (hash(x, y) < 0.2) out.push({ x: ox + 6, y: oy + 6, w: 3, h: 3, fill: C.floorD }); break;
      case 'r': floorLines(); out.push({ x: ox + 3, y: oy, w: 30, h: TILE, fill: C.rug }, { x: ox + 3, y: oy, w: 3, h: TILE, fill: C.rugG }, { x: ox + 30, y: oy, w: 3, h: TILE, fill: C.rugG }); break;
      case 'W': base(C.stone); out.push({ x: ox, y: oy + 11, w: TILE, h: 2, fill: C.stoneD }, { x: ox, y: oy + 23, w: TILE, h: 2, fill: C.stoneD }, { x: ox + (y % 2 ? 9 : 21), y: oy, w: 2, h: 12, fill: C.stoneD }, { x: ox + (y % 2 ? 21 : 9), y: oy + 12, w: 2, h: 12, fill: C.stoneD }, { x: ox, y: oy, w: TILE, h: 3, fill: C.stoneL }); break;
      case 'k': base(C.stoneD); [0, 1, 2].forEach((k) => { out.push({ x: ox + 3, y: oy + 3 + k * 10, w: TILE - 6, h: 2, fill: '#2A1A0C' }); for (let n = 0; n < 5; n++) out.push({ x: ox + 4 + n * 6, y: oy + 5 + k * 10, w: 5, h: 7, fill: ['#B5483B', '#4F6FD2', '#F5B83D', '#4FA85A', '#8C6A3F'][(n + k + x) % 5] }); }); break;
      case 'T': out.push({ x: ox, y: oy + 12, w: TILE, h: 3, fill: '#C98F4E' }, { x: ox, y: oy + 21, w: TILE, h: 3, fill: '#C98F4E' }, { x: ox + 3, y: oy + 6, w: 6, h: 24, fill: '#A3622F' }, { x: ox + 27, y: oy + 6, w: 6, h: 24, fill: '#A3622F' }, { x: ox + 3, y: oy + 6, w: 6, h: 3, fill: '#E8CFA0' }, { x: ox + 27, y: oy + 6, w: 6, h: 3, fill: '#E8CFA0' }); break;
      case 'J':
        out.push({ x: ox, y: oy + 18, w: TILE, h: 3, fill: '#C4EE90' }, { x: ox, y: oy + 21, w: TILE, h: 9, fill: '#6FA84A' }, { x: ox, y: oy + 30, w: TILE, h: 6, fill: '#3F7A34' });
        for (let k = 0; k < 3; k++) out.push({ x: ox + 3 + k * 12, y: oy + 24, w: 6, h: 3, fill: '#4F8A3A' });
        break;
      case 'U':
        floorLines();
        out.push({ x: ox + 12, y: oy, w: 12, h: 36, fill: '#6C6A7C' }, { x: ox + 15, y: oy, w: 3, h: 36, fill: '#9A97A8' }, { x: ox + 6, y: oy + 9, w: 24, h: 18, fill: '#B5483B' }, { x: ox + 9, y: oy + 12, w: 18, h: 12, fill: '#E06A55' }, { x: ox + 15, y: oy + 15, w: 6, h: 6, fill: '#5E3519' }, { x: ox + 3, y: oy + 30, w: 30, h: 3, fill: 'rgba(0,0,0,0.2)' });
        break;
      case 'V': base(C.stone); out.push({ x: ox, y: oy, w: TILE, h: 3, fill: C.stoneL }, { x: ox + 6, y: oy + 6, w: 24, h: 24, fill: '#5E3519' }, { x: ox + 9, y: oy + 9, w: 18, h: 18, fill: '#9FDCF2' }, { x: ox + 17, y: oy + 9, w: 2, h: 18, fill: '#5E3519' }, { x: ox + 9, y: oy + 17, w: 18, h: 2, fill: '#5E3519' }, { x: ox + 10, y: oy + 10, w: 4, h: 4, fill: '#FFFFFF' }); break;
      case 'K': floorLines(); out.push({ x: ox + 2, y: oy + 6, w: 32, h: 18, fill: '#8C5A2E' }, { x: ox + 2, y: oy + 6, w: 32, h: 4, fill: '#B5763E' }, { x: ox + 5, y: oy + 24, w: 4, h: 9, fill: '#5E3519' }, { x: ox + 27, y: oy + 24, w: 4, h: 9, fill: '#5E3519' }, { x: ox + 8 + (x % 2) * 10, y: oy + 2, w: 8, h: 6, fill: (x + y) % 2 ? '#F4E8C4' : '#4FA85A' }); break;
      case 'G': floorLines(); out.push({ x: ox + 1, y: oy + 12, w: 34, h: 21, fill: '#7A4B2A' }, { x: ox + 3, y: oy + 14, w: 30, h: 8, fill: '#4A2E16' }); for (let k = 0; k < 4; k++) out.push({ x: ox + 4 + k * 8, y: oy + 2 + (k % 2) * 4, w: 5, h: 12, fill: k % 2 ? '#5FA847' : '#3F8A4F' }, { x: ox + 4 + k * 8, y: oy + 1 + (k % 2) * 4, w: 5, h: 4, fill: ['#FF8FB1', '#FFE066', '#B79CFF', '#FFFFFF'][(k + x) % 4] }); break;
      case 'Q': floorLines(); break;
      case 'P': floorLines(); out.push({ x: ox + 3, y: oy + 30, w: 30, h: 3, fill: 'rgba(0,0,0,0.18)' }); break;
      case 'v': out.push({ x: ox + 3, y: oy + 3, w: 30, h: 30, fill: C.vine }); for (let k = 0; k < 9; k++) out.push({ x: ox + 3 + Math.floor(hash(x, y, k) * 9) * 3, y: oy + 3 + Math.floor(hash(x, y, k + 11) * 9) * 3, w: 6, h: 3, fill: k % 3 === 0 ? C.vineL : C.vineD }); out.push({ x: ox + 15, y: oy, w: 3, h: TILE, fill: C.vineD }); break;
      case 'w': base(C.water); out.push({ x: ox, y: oy + 30, w: TILE, h: 6, fill: C.waterD }); [[6, 6], [21, 15], [9, 24]].forEach(([dx, dy]) => out.push({ x: ox + dx, y: oy + dy, w: 12, h: 9, fill: C.pad })); out.push({ x: ox + 18, y: oy + 6, w: 6, h: 6, fill: C.lily }); break;
      case 'X': base(C.stone); out.push({ x: ox, y: oy, w: TILE, h: 3, fill: C.stoneL }, { x: ox + 6, y: oy + 6, w: 24, h: 30, fill: C.stoneD }, { x: ox + 15, y: oy + 9, w: 6, h: 6, fill: C.glow }, { x: ox + 12, y: oy + 18, w: 12, h: 3, fill: C.glow }, { x: ox + 15, y: oy + 21, w: 6, h: 9, fill: C.glow }); break;
      case ',':
        base(C.tall);
        for (let k = 0; k < 6; k++) { const bx = 3 + Math.floor(hash(x, y, k) * 9) * 3, by = 6 + Math.floor(hash(x, y, k + 20) * 7) * 3; out.push({ x: ox + bx, y: oy + by, w: 3, h: 9, fill: C.tallD }, { x: ox + bx, y: oy + by - 3, w: 3, h: 3, fill: C.tallL }); }
        break;
      case 'F':
        out.push({ x: ox + 6, y: oy + 21, w: 3, h: 6, fill: C.tuft }, { x: ox + 21, y: oy + 12, w: 3, h: 6, fill: C.tuft });
        for (let k = 0; k < 3; k++) out.push({ x: ox + 3 + Math.floor(hash(x, y, k) * 8) * 3, y: oy + 3 + Math.floor(hash(x, y, k + 9) * 8) * 3, w: 6, h: 6, fill: FLOWER[Math.floor(hash(x, y, k + 3) * FLOWER.length)] });
        break;
      case '=': case 'E': {
        const bridge = (at(x - 1, y) === '~' && at(x + 1, y) === '~') || (at(x, y - 1) === '~' && at(x, y + 1) === '~');
        if (bridge) { base(C.plank); for (let k = 0; k < 4; k++) out.push({ x: ox, y: oy + k * 9 + 8, w: TILE, h: 2, fill: C.plankD }); break; }
        base(C.path);
        for (let k = 0; k < 4; k++) out.push({ x: ox + Math.floor(hash(x, y, k) * 10) * 3 + 3, y: oy + Math.floor(hash(x, y, k + 7) * 10) * 3 + 3, w: 3, h: 3, fill: k % 2 ? C.pathD : C.pathL });
        if (t === 'E') {
          const dir = y === 0 ? 'up' : y === map.h - 1 ? 'down' : x === 0 ? 'left' : 'right';
          const horiz = dir === 'left' || dir === 'right';
          for (let k = 0; k < 3; k++) { const w = 3 * (3 - k); out.push(horiz ? { x: ox + (dir === 'left' ? 6 + k * 6 : 30 - k * 6 - 3), y: oy + 18 - w / 2, w: 3, h: w, fill: C.gold } : { x: ox + 18 - w / 2, y: oy + (dir === 'up' ? 6 + k * 6 : 30 - k * 6 - 3), w, h: 3, fill: C.gold }); }
        }
        break;
      }
      case '~': {
        base(C.water);
        if (at(x, y + 1) !== '~') out.push({ x: ox, y: oy + 30, w: TILE, h: 6, fill: C.waterD });
        out.push({ x: ox + 6 + Math.floor(hash(x, y) * 4) * 3, y: oy + 9 + Math.floor(hash(x, y, 4) * 3) * 6, w: 9, h: 3, fill: C.waterL });
        break;
      }
      case 'H': {
        const roof = at(x, y - 1) !== 'H' && at(x, y - 1) !== 'D' && at(x, y - 1) !== 'd';
        if (roof) { base(C.roof); for (let k = 0; k < 3; k++) out.push({ x: ox, y: oy + 9 + k * 12, w: TILE, h: 3, fill: C.roofD }); }
        else { base(C.wall); out.push({ x: ox, y: oy + 33, w: TILE, h: 3, fill: C.wallD }); if (x % 2 === 0) out.push({ x: ox + 9, y: oy + 9, w: 18, h: 15, fill: C.glass }, { x: ox + 17, y: oy + 9, w: 2, h: 15, fill: C.wallD }); }
        break;
      }
      case 'D':
        base(C.wall); out.push({ x: ox + 9, y: oy + 9, w: 18, h: 27, fill: C.door }, { x: ox + 21, y: oy + 21, w: 3, h: 3, fill: C.gold }, { x: ox + 15, y: oy + 2, w: 6, h: 6, fill: '#4FA85A' }, { x: ox + 17, y: oy + 0, w: 2, h: 10, fill: '#4FA85A' });
        break;
      case 'd': {
        const inside = map.indoor;
        if (inside) base(C.floor); else base(C.wall);
        out.push({ x: ox + 6, y: oy + 3, w: 24, h: 33, fill: C.door }, { x: ox + 9, y: oy + 6, w: 18, h: 30, fill: '#9B6A3C' }, { x: ox + 21, y: oy + 21, w: 3, h: 3, fill: C.gold });
        break;
      }
    }
  }
  return out;
}

/** Static map art. Trees, rocks and signs are SVG symbols reused per tile to keep the element count low. */
function MapSvgBase({ map, openedKey, opened, mood = 'normal' }: { map: GameMap; openedKey: string; opened: ReadonlySet<string>; mood?: Mood }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rects = useMemo(() => tileRects(map, opened, mood), [map, openedKey, mood]);
  const sym = useMemo(() => ({ tree: gridRects(spriteGrid('tree', TREE_PAL), 0, 0), treeDry: gridRects(spriteGrid('tree', DRY_PAL), 0, 0), pine: gridRects(spriteGrid('conifer', PINE_PAL), 0, 0), rock: gridRects(rockGrid, 0, 0), sign: gridRects(signGrid, 0, 0), chest: gridRects(chestGrid, 0, 0), chestOpen: gridRects(chestOpenGrid, 0, 0), boulder: gridRects(boulderGrid, 0, 0), pedestal: gridRects(pedestalGrid, 0, 0), bush: gridRects(BUSH, 0, 0), pot: gridRects(POT, 0, 0), log: gridRects(LOG, 0, 0), fire: gridRects(FIRE, 0, 0), lamp: gridRects(LAMP, 0, 0), fountain: gridRects(FOUNT, 0, 0), hay: gridRects(HAY, 0, 0) }), []);
  const uses = useMemo(() => {
    const list: { key: string; id: string; x: number; y: number }[] = [];
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const t = tileAt(map, x, y, opened);
      const id = t === '#' ? (map.region === 'timbers' && hash(x, y, 5) < 0.45 ? 'pine' : mood === 'blight' && hash(x, y, 6) < 0.5 ? 'treeDry' : 'tree') : t === 'R' ? 'rock' : t === 'S' ? 'sign' : t === 'C' ? 'chest' : t === 'c' ? 'chestOpen' : t === 'b' ? 'boulder' : t === 'P' ? 'pedestal' : t === 'B' ? 'bush' : t === 'Q' ? 'pot' : t === 'L' ? 'log' : t === 'Z' ? 'fire' : t === 'N' ? 'lamp' : t === 'O' ? 'fountain' : t === 'Y' ? 'hay' : null;
      if (id) list.push({ key: `${x},${y}`, id, x: x * TILE, y: y * TILE });
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, openedKey, mood]);
  return (
    <Svg width={map.w * TILE} height={map.h * TILE} style={crispSvg}>
      <Defs>{(['tree', 'treeDry', 'pine', 'rock', 'sign', 'chest', 'chestOpen', 'boulder', 'pedestal', 'bush', 'pot', 'log', 'fire', 'lamp', 'fountain', 'hay'] as const).map((k) => <G key={k} id={`sym-${k}`}>{PRIM(k, sym[k])}</G>)}</Defs>
      <Rect x={0} y={0} width={map.w * TILE} height={map.h * TILE} fill={map.indoor ? C.floor : paletteFor(map.region, mood).grass} />
      {PRIM('t', rects)}
      {uses.map((u) => <Use key={u.key} href={`#sym-${u.id}`} x={u.x} y={u.y} />)}
    </Svg>
  );
}
export const MapSvg = memo(MapSvgBase);

export type PickupKind = keyof typeof PICK_ART;
/** Small collectible drawn from the same pixel grids as the map. */
export function PickupSprite({ kind }: { kind: PickupKind }) {
  const rects = useMemo(() => gridRects(PICK_ART[kind], 0, 0), [kind]);
  return <Svg width={TILE} height={TILE} style={crispSvg}>{PRIM('p', rects)}</Svg>;
}
export { SPRITE_SIZE };
