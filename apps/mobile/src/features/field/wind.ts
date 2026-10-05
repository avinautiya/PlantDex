import { roundCoord } from './nearby';

/** Current wind at the player's (rounded) location from Open-Meteo, free and keyless. */
export type Wind = { kmh: number; gust: number; fromDeg: number; live: boolean };
export const CALM: Wind = { kmh: 8, gust: 12, fromDeg: 200, live: false };

export const windUrl = (lat: number, lng: number) =>
  `https://api.open-meteo.com/v1/forecast?latitude=${roundCoord(lat)}&longitude=${roundCoord(lng)}&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=kmh`;

export function parseWind(json: unknown): Wind | null {
  const c = (json as { current?: { wind_speed_10m?: number; wind_direction_10m?: number; wind_gusts_10m?: number } } | null)?.current;
  if (!c || typeof c.wind_speed_10m !== 'number' || typeof c.wind_direction_10m !== 'number') return null;
  return { kmh: Math.max(0, c.wind_speed_10m), gust: Math.max(c.wind_speed_10m, c.wind_gusts_10m ?? c.wind_speed_10m), fromDeg: ((c.wind_direction_10m % 360) + 360) % 360, live: true };
}

const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const compass = (deg: number) => DIRS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
/** 0 (still) to 1 (a strong breeze or more): drives how many streaks blow and how fast. */
export const windStrength = (kmh: number) => Math.max(0.15, Math.min(1, kmh / 35));
/** Windy days are seed days: plants whose seeds ride the wind. */
export const WIND_SEEDERS = ['dandelion', 'milkweed', 'cottonwood', 'sycamore', 'bluestem'];
export const isWindy = (w: Wind) => w.kmh >= 15;
