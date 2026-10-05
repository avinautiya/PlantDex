import { between, pick, rng, seedOf } from './rng';
import { WALKABLE, type GameMap } from './maps';
import type { Region } from './encounter';

/**
 * Wild plants you can see on the map. Green ring = native (befriend it), red ring = Blight (battle it).
 * They refresh each visit after a few minutes, so a habitat always has something to find.
 */
export type Spawn = { id: string; x: number; y: number; kind: 'native' | 'blight'; speciesId: string; level: number };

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
      out.push({ id: `${kind}${out.length}`, x, y, kind, speciesId: pick(r, speciesPool), level: between(r, region.levels[0], region.levels[1]) });
      return;
    }
  };
  const fresh = region.natives.filter((n) => !owned.has(n));
  for (let i = 0; i < counts.natives; i++) take('native', fresh.length > 0 && r() < 0.7 ? fresh : region.natives);
  for (let i = 0; i < counts.blight; i++) take('blight', region.blight);
  return out;
}
