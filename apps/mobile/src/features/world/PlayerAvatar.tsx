import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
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

export function PlayerAvatar({ motion, avatarId }: { motion: PlayerMotion; avatarId: AvatarId }) {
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
  const frameX = -(visibleFrame % 4) * 72;
  const frameY = -Math.floor(visibleFrame / 4) * 72;
  const avatar = AVATARS.find((candidate) => candidate.id === avatarId) ?? AVATARS[0];
  return <View pointerEvents="none" style={styles.wrap}><View style={[styles.range, motion.isLive && styles.liveRange]} /><Animated.View style={[styles.heading, heading]}><Text style={styles.headingText}>▲</Text></Animated.View><Animated.View style={[styles.avatar, animated]}><View style={styles.frame}><Image source={avatar.source} style={[styles.sheet, { transform: [{ translateX: frameX }, { translateY: frameY }] }]} /></View></Animated.View><View style={styles.tag}><View style={[styles.dot, motion.isLive && styles.liveDot]} /><Text style={styles.tagText}>{motion.isLive ? 'EXPLORING' : 'DEMO WALK'}</Text></View></View>;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: '50%', top: '50%', width: 118, height: 118, marginLeft: -59, marginTop: -59, alignItems: 'center', justifyContent: 'center' }, range: { position: 'absolute', width: 108, height: 108, borderRadius: 54, borderWidth: 1.5, borderColor: 'rgba(50, 194, 166, 0.34)', backgroundColor: 'rgba(72, 220, 178, 0.08)' }, liveRange: { borderColor: 'rgba(42, 160, 219, 0.48)' }, heading: { position: 'absolute', top: 0, width: 108, height: 108, alignItems: 'center' }, headingText: { color: '#2B8C7D', fontSize: 9, textShadowColor: '#FFFFFF', textShadowRadius: 4 }, avatar: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center' }, frame: { width: 72, height: 72, overflow: 'hidden' }, sheet: { position: 'absolute', width: 288, height: 144 }, tag: { position: 'absolute', bottom: -1, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 20, paddingHorizontal: 7, paddingVertical: 4, backgroundColor: 'rgba(255,255,255,0.92)', shadowColor: '#497565', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }, dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#F2A43A' }, liveDot: { backgroundColor: '#2AA0DB' }, tagText: { fontSize: 7, fontWeight: '800', letterSpacing: 0.55, color: '#397060' },
});
