import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { crispImage } from '../../design/pixel';
import { PlantSprite } from '../dex/PlantSprite';
import { speciesOf } from './stats';
import { AVATARS, type AvatarId } from '../world/PlayerAvatar';
import { visibleEntities, type GameMap } from './maps';
import { REGIONS } from './encounter';
import type { Cond } from './script';
import { MapSvg, TILE } from './tiles';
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
};

export function WorldView({ map, x, y, dir, moving, snapKey, avatarId, opened, restored, show }: Props) {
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
  cell: { width: TILE, height: TILE, overflow: 'hidden' },
  sheet: { position: 'absolute', width: 144, height: 72 },
});
