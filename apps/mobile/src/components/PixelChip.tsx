import { Pressable, StyleSheet, Text } from 'react-native';
import { pixelFont, px } from '../design/pixel';
import { PixelBox } from './PixelBox';

/** Selectable pixel chip used for filters and choices. Sized for thumbs, not cursors. */
export function PixelChip({ label, on, onPress, accent, small }: { label: string; on: boolean; onPress: () => void; accent: string; small?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={onPress} hitSlop={4}>
    <PixelBox t={2} depth={on ? 0 : 1} padding={small ? 5 : 8} fill={on ? accent : px.cream}>
      <Text numberOfLines={1} style={[styles.t, small && { fontSize: 13 }, on && { color: '#FFFFFF' }]}>{label}</Text>
    </PixelBox>
  </Pressable>;
}
const styles = StyleSheet.create({ t: { fontFamily: pixelFont, fontSize: 14, letterSpacing: 0.3, color: px.ink, paddingHorizontal: 4, textAlign: 'center' } });
