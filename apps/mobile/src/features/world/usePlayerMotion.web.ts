import { useEffect, useState } from 'react';
import type { PlayerMotion } from './usePlayerMotion.native';

const demo: PlayerMotion = { coordinate: [-96.8236, 33.1507], heading: 18, speed: 0.55, isLive: false };
/** Browser workbench animation. Native builds receive actual GPS speed + heading. */
export function usePlayerMotion() {
  const [motion, setMotion] = useState(demo);
  useEffect(() => {
    const timer = setInterval(() => setMotion((current) => ({ ...current, heading: (current.heading + 7) % 360, speed: 0.35 + Math.abs(Math.sin(Date.now() / 1300)) * 0.85 })), 950);
    return () => clearInterval(timer);
  }, []);
  return motion;
}
