import { useEffect, useState } from 'react';
import type { PlayerMotion } from './usePlayerMotion.native';

/** `?lat=..&lng=..` pins the player anywhere (for checking other places); otherwise the browser's real location is used. */
function pinned(): [number, number] | null {
  const q = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search);
  const lat = parseFloat(q.get('lat') ?? ''), lng = parseFloat(q.get('lng') ?? '');
  return Number.isFinite(lat) && Number.isFinite(lng) ? [lng, lat] : null;
}
const pin = pinned();
/** Used only until the browser shares a location, or if the player declines. */
const FALLBACK: [number, number] = [-96.7736532, 33.1029959];
const demo: PlayerMotion = { coordinate: pin ?? FALLBACK, heading: 18, speed: 0.55, isLive: false };

/**
 * Web: follow the real device location through the browser (it asks the player first). Foreground only,
 * nothing stored. Without permission it falls back to a demo walk so the screen still works.
 */
export function usePlayerMotion(enabled = true) {
  const [motion, setMotion] = useState(demo);
  useEffect(() => {
    if (!enabled || pin || typeof navigator === 'undefined' || !navigator.geolocation) return;
    const id = navigator.geolocation.watchPosition(
      (p) => setMotion({ coordinate: [p.coords.longitude, p.coords.latitude], heading: p.coords.heading ?? 0, speed: Math.max(0, p.coords.speed ?? 0), isLive: true }),
      () => { /* declined or unavailable: keep the demo */ },
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 20_000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [enabled]);
  useEffect(() => {
    if (!enabled || motion.isLive) return;
    const timer = setInterval(() => setMotion((current) => (current.isLive ? current : { ...current, heading: (current.heading + 7) % 360, speed: 0.35 + Math.abs(Math.sin(Date.now() / 1300)) * 0.85 })), 950);
    return () => clearInterval(timer);
  }, [enabled, motion.isLive]);
  return enabled ? motion : { ...motion, speed: 0, isLive: false };
}
