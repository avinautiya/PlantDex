import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { PixelBox } from '../../components/PixelBox';
import { crispImage, crispSvg, pixelFont, px } from '../../design/pixel';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import type { PlayerMotion } from './usePlayerMotion.native';

export const AVATARS = [
  { id: 'fox', name: 'Fox Scout', accent: '#D9843C', source: require('../../../assets/avatars/fox-scout-pixel-walk-8.png') },
  { id: 'panda', name: 'Red Panda', accent: '#C95E38', source: require('../../../assets/avatars/red-panda-pixel-walk-8.png') },
  { id: 'otter', name: 'River Otter', accent: '#299FA1', source: require('../../../assets/avatars/otter-pixel-walk-8.png') },
  { id: 'rabbit', name: 'Night Rabbit', accent: '#6379D8', source: require('../../../assets/avatars/rabbit-pixel-walk-8.png') },
  { id: 'tabby', name: 'Trail Tabby', accent: '#D86E5B', source: require('../../../assets/avatars/tabby-pixel-walk-8.png') },
  { id: 'shiba', name: 'Shiba Guide', accent: '#8B5A83', source: require('../../../assets/avatars/shiba-pixel-walk-8.png') },
] as const;

export type AvatarId = (typeof AVATARS)[number]['id'];
const walkFrames = [0, 1, 2, 3, 7, 6, 5, 4];


const RING_CELL = 6;
const RING_R = 9;
const ringCells = (() => {
  const cells: { x: number; y: number; edge: boolean }[] = [];
  for (let y = -RING_R; y <= RING_R; y++) for (let x = -RING_R; x <= RING_R; x++) {
    const d = Math.hypot(x, y);
    if (d <= RING_R + 0.5) cells.push({ x, y, edge: d > RING_R - 0.9 });
  }
  return cells;
})();
const RING_SIZE = (RING_R * 2 + 1) * RING_CELL;

function PixelRing({ live, color }: { live: boolean; color: string }) {
  return <Svg width={RING_SIZE} height={RING_SIZE} style={[styles.range, crispSvg]}>
    {ringCells.map((c) => <Rect key={`${c.x}_${c.y}`} x={(c.x + RING_R) * RING_CELL} y={(c.y + RING_R) * RING_CELL} width={RING_CELL} height={RING_CELL} fill={c.edge ? color : '#FFFFFF'} opacity={c.edge ? (live ? 0.85 : 0.6) : 0.12} />)}
  </Svg>;
}

export function PlayerAvatar({ motion, avatarId, shiftY = 0 }: { motion: PlayerMotion; avatarId: AvatarId; shiftY?: number }) {
  const bob = useSharedValue(0);
  const [phase, setPhase] = useState(0);
  useEffect(() => { bob.value = withRepeat(withTiming(1, { duration: 900 }), -1, true); }, [bob]);
  useEffect(() => {
    if (motion.speed <= 0.08) return;
    const cadence = Math.max(82, 220 - Math.min(motion.speed, 1.5) * 65);
    const timer = setInterval(() => setPhase((current) => (current + 1) % walkFrames.length), cadence);
    return () => clearInterval(timer);
  }, [motion.speed]);
  const animated = useAnimatedStyle(() => ({ transform: [{ translateY: motion.speed > 0.4 ? -1 - bob.value * 2 : 0 }] }));
  const heading = useAnimatedStyle(() => ({ transform: [{ rotate: `${motion.heading}deg` }] }));
  const visibleFrame = motion.speed <= 0.08 ? 0 : walkFrames[phase];
  const frameX = -(visibleFrame % 4) * 54;
  const frameY = -Math.floor(visibleFrame / 4) * 54;
  const avatar = AVATARS.find((candidate) => candidate.id === avatarId) ?? AVATARS[0];
  return <View pointerEvents="none" style={[styles.wrap, { transform: [{ translateY: shiftY }] }]}>
    <PixelRing live={motion.isLive} color={motion.isLive ? px.sky : avatar.accent} />
    <Animated.View style={[styles.heading, heading]}><View style={[styles.arrow, { backgroundColor: px.ink }]}><View style={[styles.arrowTip, { backgroundColor: avatar.accent }]} /></View></Animated.View>
    <View style={styles.footShadow} />
    <Animated.View style={[styles.avatar, animated]}><View style={styles.frame}><Image source={avatar.source} resizeMethod="scale" style={[styles.sheet, crispImage, { transform: [{ translateX: frameX }, { translateY: frameY }] }]} /></View></Animated.View>
    <View style={styles.tag}><PixelBox t={2} depth={1} padding={2} fill={px.cream}><View style={styles.tagRow}><View style={[styles.dot, { backgroundColor: motion.isLive ? px.sky : px.gold }]} /><Text style={styles.tagText}>{motion.isLive ? 'EXPLORING' : 'DEMO WALK'}</Text></View></PixelBox></View>
  </View>;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: '50%', top: '50%', width: RING_SIZE, height: RING_SIZE, marginLeft: -RING_SIZE / 2, marginTop: -RING_SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  range: { position: 'absolute' },
  heading: { position: 'absolute', top: 0, width: RING_SIZE, height: RING_SIZE, alignItems: 'center' },
  arrow: { width: 10, height: 10, marginTop: -4, alignItems: 'center', justifyContent: 'center' }, arrowTip: { width: 4, height: 4 },
  footShadow: { position: 'absolute', bottom: RING_SIZE / 2 - 26, width: 28, height: 6, backgroundColor: 'rgba(40,60,40,0.3)' },
  avatar: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center' }, frame: { width: 54, height: 54, overflow: 'hidden' }, sheet: { position: 'absolute', width: 216, height: 108 },
  tag: { position: 'absolute', bottom: -14 }, tagRow: { flexDirection: 'row', alignItems: 'center', gap: 5 }, dot: { width: 6, height: 6 },
  tagText: { fontFamily: pixelFont, fontSize: 14, letterSpacing: 0.5, color: px.ink },
});
