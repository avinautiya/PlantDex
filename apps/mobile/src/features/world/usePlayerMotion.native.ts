import { useEffect, useState } from 'react';
import * as Location from 'expo-location';

export type PlayerMotion = { coordinate: [number, number]; heading: number; speed: number; isLive: boolean };
const fallback: PlayerMotion = { coordinate: [-96.7736532, 33.1029959], heading: 18, speed: 0, isLive: false };

/** Foreground-only: no background tracking and no stored location history. */
export function usePlayerMotion() {
  const [motion, setMotion] = useState<PlayerMotion>(fallback);
  useEffect(() => {
    let subscription: Location.LocationSubscription | undefined;
    let active = true;
    const start = async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted' || !active) return;
      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, distanceInterval: 1, timeInterval: 1000 },
        (location) => {
          if (!active) return;
          setMotion({ coordinate: [location.coords.longitude, location.coords.latitude], heading: location.coords.heading ?? fallback.heading, speed: Math.max(0, location.coords.speed ?? 0), isLive: true });
        },
      );
    };
    void start();
    return () => { active = false; subscription?.remove(); };
  }, []);
  return motion;
}
