import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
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
      <View style={[styles.ring, { borderColor: sp.kind === 'native' ? '#3FD07A' : '#E0533F', backgroundColor: sp.kind === 'native' ? 'rgba(63,208,122,0.22)' : 'rgba(224,83,63,0.25)' }]} />
      <Animated.View style={hop}><PlantSprite species={speciesOf(sp.speciesId)} size={32} /></Animated.View>
    </Animated.View>
  );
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
};

export function WorldView({ map, x, y, dir, moving, snapKey, avatarId, opened, restored, show, spawns, pickups, marker }: Props) {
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
    const cy = mh <= size.h ? (size.h - mh) / 2 : Math.min(0, Math.max(size.h - mh, size.h / 2 - (py.value + TILE / 2)));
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
          return <View key={e.id} style={[styles.abs, { left: e.x * TILE, top: e.y * TILE }]}><Sprite avatarId={e.avatar} frame={0} flip={e.x > map.w / 2} /></View>;
        })}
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
  ring: { position: 'absolute', left: 1, right: 1, bottom: 1, height: 14, borderWidth: 3, borderRadius: 14 },
  marker: { width: 18, height: 18, backgroundColor: '#F5B83D', borderWidth: 3, borderColor: '#14231B', transform: [{ rotate: '45deg' }] },
  cell: { width: TILE, height: TILE, overflow: 'hidden' },
  sheet: { position: 'absolute', width: 144, height: 72 },
});
