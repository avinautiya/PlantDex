import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { crispImage } from '../../design/pixel';
import { PlantSprite } from '../dex/PlantSprite';
import { speciesOf } from './stats';
import { AVATARS, type AvatarId } from '../world/PlayerAvatar';
import { visibleEntities, type GameMap, type Pickup } from './maps';
import { REGIONS } from './encounter';
import type { Cond } from './script';
import { MapSvg, PickupSprite, TILE } from './tiles';
import type { Spawn } from './spawns';
import type { Dir, RegionId } from './types';

const SHEET_FRAMES = [0, 1, 2, 3, 7, 6, 5, 4];
export const STEP_MS = 140;
const PAD_TOP = 110, PAD_BOTTOM = 120;

function Sprite({ avatarId, frame, flip }: { avatarId: AvatarId; frame: number; flip?: boolean }) {
  const a = AVATARS.find((x) => x.id === avatarId) ?? AVATARS[0];
  return (
    <View style={[styles.cell, flip && { transform: [{ scaleX: -1 }] }]}>
      <Image source={a.source} resizeMethod="scale" style={[styles.sheet, crispImage, { left: -(frame % 4) * TILE, top: -Math.floor(frame / 4) * TILE }]} />
    </View>
  );
}

function SpawnView({ sp }: { sp: Spawn }) {
  const x = useSharedValue(sp.x * TILE), y = useSharedValue(sp.y * TILE), bob = useSharedValue(0);
  useEffect(() => {
    x.value = withTiming(sp.x * TILE, { duration: 600, easing: Easing.linear });
    y.value = withTiming(sp.y * TILE, { duration: 600, easing: Easing.linear });
    bob.value = withTiming(1, { duration: 0 });
  }, [sp.x, sp.y, x, y, bob]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
  const hop = useAnimatedStyle(() => ({ transform: [{ translateY: Math.round(((x.value + y.value) / 6) % 2) * -3 }] }));
  return (
    <Animated.View style={[styles.abs, { left: 0, top: 0, width: TILE, height: TILE, alignItems: 'center', justifyContent: 'center' }, st]}>
      <View style={[styles.ring, { borderColor: sp.rare ? '#F5B83D' : sp.kind === 'native' ? '#3FD07A' : '#E0533F', backgroundColor: sp.rare ? 'rgba(245,184,61,0.3)' : sp.kind === 'native' ? 'rgba(63,208,122,0.22)' : 'rgba(224,83,63,0.25)' }]} />
      <Animated.View style={hop}><PlantSprite species={speciesOf(sp.speciesId)} size={32} /></Animated.View>
    </Animated.View>
  );
}

const CRITTER = ['#FF8FB1', '#FFE066', '#B79CFF', '#FFFFFF', '#6EC4E8'];
/** A butterfly or bird that drifts around. Purely visual. */
function Critter({ w, h, i }: { w: number; h: number; i: number }) {
  const x = useSharedValue((i * 97) % Math.max(w - 8, 1)), y = useSharedValue((i * 151) % Math.max(h - 8, 1));
  useEffect(() => {
    const t = setInterval(() => {
      x.value = withTiming(Math.max(0, Math.min(w - 8, x.value + (Math.random() - 0.5) * 220)), { duration: 1800, easing: Easing.inOut(Easing.quad) });
      y.value = withTiming(Math.max(0, Math.min(h - 8, y.value + (Math.random() - 0.5) * 220)), { duration: 1800, easing: Easing.inOut(Easing.quad) });
    }, 1900 + i * 130);
    return () => clearInterval(t);
  }, [w, h, i, x, y]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
  const flap = useSharedValue(0);
  useEffect(() => { const t = setInterval(() => { flap.value = flap.value ? 0 : 1; }, 160 + i * 20); return () => clearInterval(t); }, [flap, i]);
  const wing = useAnimatedStyle(() => ({ height: flap.value ? 3 : 7 }));
  return <Animated.View pointerEvents="none" style={[styles.abs, { left: 0, top: 0 }, st]}><Animated.View style={[{ width: 9, backgroundColor: CRITTER[i % CRITTER.length], borderWidth: 1, borderColor: '#14231B' }, wing]} /></Animated.View>;
}

type Props = {
  map: GameMap;
  x: number; y: number; dir: Dir; moving: boolean;
  /** Changing this snaps the camera instead of walking (map change, load). */
  snapKey: string;
  avatarId: AvatarId;
  opened: ReadonlySet<string>;
  /** Habitats whose Blight Lord is beaten: their boss tile shows the saved guardian instead. */
  restored: RegionId[];
  show: (c?: Cond) => boolean;
  spawns: Spawn[];
  pickups: Pickup[];
  /** Tile the objective arrow points at. */
  marker: { x: number; y: number } | null;
  /** Trainer currently shouting "!" at the player. */
  alert?: string | null;
};

export function WorldView({ map, x, y, dir, moving, snapKey, avatarId, opened, restored, show, spawns, pickups, marker, alert }: Props) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const px = useSharedValue(x * TILE), py = useSharedValue(y * TILE);
  const lastSnap = useRef(snapKey);
  const [frame, setFrame] = useState(0);
  const mw = map.w * TILE, mh = map.h * TILE;
  const openedKey = [...opened].filter((k) => k.startsWith(`${map.id}:`)).sort().join('|');

  useEffect(() => {
    if (lastSnap.current !== snapKey) { lastSnap.current = snapKey; px.value = x * TILE; py.value = y * TILE; return; }
    px.value = withTiming(x * TILE, { duration: STEP_MS, easing: Easing.linear });
    py.value = withTiming(y * TILE, { duration: STEP_MS, easing: Easing.linear });
  }, [x, y, snapKey, px, py]);

  useEffect(() => {
    if (!moving) return;
    const t = setInterval(() => setFrame((f) => (f + 1) % SHEET_FRAMES.length), 90);
    return () => clearInterval(t);
  }, [moving]);

  const cam = useAnimatedStyle(() => {
    const cx = mw <= size.w ? (size.w - mw) / 2 : Math.min(0, Math.max(size.w - mw, size.w / 2 - (px.value + TILE / 2)));
    // the HUD covers the top and the controls the bottom, so the camera may slide past the map edge by that much
    const cy = Math.min(PAD_TOP, Math.max(size.h - mh - PAD_BOTTOM, size.h / 2 - (py.value + TILE / 2)));
    return { transform: [{ translateX: cx }, { translateY: cy }] };
  });
  const me = useAnimatedStyle(() => ({ transform: [{ translateX: px.value }, { translateY: py.value }] }));

  return (
    <View style={styles.view} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <Animated.View style={[{ width: mw, height: mh }, cam]}>
        <MapSvg map={map} opened={opened} openedKey={openedKey} />
        {visibleEntities(map, show).map((e) => {
          if (e.kind === 'boss') {
            const saved = e.region && restored.includes(e.region);
            const sp = speciesOf(saved ? REGIONS[e.region as RegionId].guardian : e.sprite ?? 'tallow');
            const big = e.id === 'heart';
            return <View key={e.id} style={[styles.abs, { left: e.x * TILE - (big ? 36 : 9), top: e.y * TILE - (big ? 60 : 22) }]}><PlantSprite species={sp} size={big ? 108 : 54} /></View>;
          }
          return (
            <View key={e.id} style={[styles.abs, { left: e.x * TILE, top: e.y * TILE }]}>
              <Sprite avatarId={e.avatar} frame={0} flip={e.x > map.w / 2} />
              {e.crew && <View style={styles.cap} />}
              {alert === e.id && <View style={styles.bang}><Text style={styles.bangText}>!</Text></View>}
            </View>
          );
        })}
        {map.region && !map.indoor && Array.from({ length: 9 }, (_, i) => <Critter key={`${map.id}${i}`} w={mw} h={mh} i={i} />)}
        {pickups.map((p) => <View key={p.id} style={[styles.abs, { left: p.x * TILE, top: p.y * TILE }]}><PickupSprite kind={p.kind} /></View>)}
        {spawns.map((sp) => <SpawnView key={sp.id} sp={sp} />)}
        {marker && <View style={[styles.abs, styles.marker, { left: marker.x * TILE + TILE / 2 - 9, top: marker.y * TILE - 22 }]} pointerEvents="none" />}
        <Animated.View style={[styles.abs, { left: 0, top: 0 }, me]}>
          <Sprite avatarId={avatarId} frame={moving ? SHEET_FRAMES[frame] : 0} flip={dir === 'left'} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  view: { flex: 1, overflow: 'hidden', backgroundColor: '#14231B' },
  abs: { position: 'absolute' },
  cap: { position: 'absolute', left: 9, top: 1, width: 18, height: 6, backgroundColor: '#D8442B', borderWidth: 2, borderColor: '#5E1A10' },
  bang: { position: 'absolute', left: 9, top: -26, width: 18, height: 22, backgroundColor: '#FFFFFF', borderWidth: 3, borderColor: '#14231B', alignItems: 'center', justifyContent: 'center' },
  bangText: { fontSize: 14, fontWeight: '900', color: '#D8442B', lineHeight: 16 },
  ring: { position: 'absolute', left: 1, right: 1, bottom: 1, height: 14, borderWidth: 3, borderRadius: 14 },
  marker: { width: 18, height: 18, backgroundColor: '#F5B83D', borderWidth: 3, borderColor: '#14231B', transform: [{ rotate: '45deg' }] },
  cell: { width: TILE, height: TILE, overflow: 'hidden' },
  sheet: { position: 'absolute', width: 144, height: 72 },
});
