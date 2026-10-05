import { useEffect, useState } from 'react';
import type { PlayerMotion } from './usePlayerMotion.native';

/** Dev preview: `?lat=..&lng=..` places the player anywhere to check different surroundings. */
function startCoordinate(): [number, number] {
  const q = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search);
  const lat = parseFloat(q.get('lat') ?? ''), lng = parseFloat(q.get('lng') ?? '');
  return Number.isFinite(lat) && Number.isFinite(lng) ? [lng, lat] : [-96.7736532, 33.1029959];
}
const start = startCoordinate();
const demo: PlayerMotion = { coordinate: start, heading: 18, speed: 0.55, isLive: false };
/** Browser workbench animation. Native builds receive actual GPS speed + heading. */
export function usePlayerMotion() {
  const [motion, setMotion] = useState(demo);
  useEffect(() => {
    const timer = setInterval(() => setMotion((current) => ({ ...current, heading: (current.heading + 7) % 360, speed: 0.35 + Math.abs(Math.sin(Date.now() / 1300)) * 0.85 })), 950);
    return () => clearInterval(timer);
  }, []);
  return motion;
}
