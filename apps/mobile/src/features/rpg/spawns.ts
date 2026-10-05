import { between, pick, rng, seedOf } from './rng';
import { WALKABLE, type GameMap } from './maps';
import type { Region } from './encounter';

/**
 * Wild plants you can see on the map. Green ring = native (befriend it), red ring = Blight (battle it).
 * They refresh each visit after a few minutes, so a habitat always has something to find.
 */
export type Spawn = { id: string; x: number; y: number; kind: 'native' | 'blight'; speciesId: string; level: number; /** Where it spawned; it wanders within a few tiles of here. */ hx: number; hy: number; rare?: boolean };

export function makeSpawns(map: GameMap, region: Region, owned: ReadonlySet<string>, epoch: number, counts = { natives: 10, blight: 5 }): Spawn[] {
  const r = rng(seedOf(`spawn:${map.id}:${epoch}`));
  const blocked = new Set<string>([...map.entities.map((e) => `${e.x},${e.y}`), ...map.pickups.map((p) => `${p.x},${p.y}`), ...map.interact.map((i) => `${i.x},${i.y}`), ...map.exits.map((e) => `${e.x},${e.y}`)]);
  const open = (x: number, y: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => WALKABLE.has(map.tiles[y + dy]?.[x + dx] ?? '#')).length >= 3;
  const candidates: [number, number][] = [];
  for (let y = 4; y < map.h - 5; y++) for (let x = 1; x < map.w - 1; x++) {
    const t = map.tiles[y][x];
    if ((t === ',' || t === 'F' || t === '.') && open(x, y) && !blocked.has(`${x},${y}`)) candidates.push([x, y]);
  }
  const out: Spawn[] = [];
  const far = (x: number, y: number) => out.every((s) => Math.abs(s.x - x) + Math.abs(s.y - y) >= 4);
  const take = (kind: Spawn['kind'], speciesPool: string[]) => {
    for (let tries = 0; candidates.length && tries < 300; tries++) {
      const [x, y] = candidates[Math.floor(r() * candidates.length)];
      if (!far(x, y) || (map.tiles[y][x] === '.' && r() < 0.6)) continue; // prefer grass patches and flowers
      out.push({ id: `${kind}${out.length}`, x, y, kind, speciesId: pick(r, speciesPool), level: between(r, region.levels[0], region.levels[1]), hx: x, hy: y });
      return;
    }
  };
  const fresh = region.natives.filter((n) => !owned.has(n));
  for (let i = 0; i < counts.natives; i++) take('native', fresh.length > 0 && r() < 0.7 ? fresh : region.natives);
  for (let i = 0; i < counts.blight; i++) take('blight', region.blight);
  return out;
}

const STEPS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export type Mover = { map: GameMap; opened: ReadonlySet<string>; player: { x: number; y: number }; blocked: (x: number, y: number) => boolean; r: () => number };

/**
 * One life-tick for every wild plant. Blight hunts you inside 5 tiles, natives shy away inside 2 and otherwise
 * both drift around their home. Returns the new list and the Blight (if any) that reached you.
 */
export function stepSpawns(list: Spawn[], m: Mover, walkable: (map: GameMap, x: number, y: number, o: ReadonlySet<string>) => boolean): { list: Spawn[]; ambusher: Spawn | null } {
  const taken = new Set(list.map((s) => `${s.x},${s.y}`));
  let ambusher: Spawn | null = null;
  const out = list.map((s) => {
    const d = Math.abs(s.x - m.player.x) + Math.abs(s.y - m.player.y);
    if (s.kind === 'blight' && d === 1) { ambusher = ambusher ?? s; return s; }
    const hunt = s.kind === 'blight' && d <= 5 && m.r() < 0.75;
    const flee = s.kind === 'native' && d <= 2 && m.r() < 0.6;
    if (!hunt && !flee && m.r() > 0.35) return s;
    const opts = STEPS.map(([dx, dy]) => ({ x: s.x + dx, y: s.y + dy })).filter((p) => walkable(m.map, p.x, p.y, m.opened) && !taken.has(`${p.x},${p.y}`) && !m.blocked(p.x, p.y) && !(p.x === m.player.x && p.y === m.player.y) && Math.abs(p.x - s.hx) + Math.abs(p.y - s.hy) <= (hunt ? 9 : 4));
    if (!opts.length) return s;
    const dist = (p: { x: number; y: number }) => Math.abs(p.x - m.player.x) + Math.abs(p.y - m.player.y);
    const pickOpt = hunt ? opts.reduce((a, b) => (dist(b) < dist(a) ? b : a)) : flee ? opts.reduce((a, b) => (dist(b) > dist(a) ? b : a)) : opts[Math.floor(m.r() * opts.length)];
    taken.delete(`${s.x},${s.y}`); taken.add(`${pickOpt.x},${pickOpt.y}`);
    const moved = { ...s, x: pickOpt.x, y: pickOpt.y };
    if (s.kind === 'blight' && dist(pickOpt) === 1) ambusher = ambusher ?? moved;
    return moved;
  });
  return { list: out, ambusher };
}
