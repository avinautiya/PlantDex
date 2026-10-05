import { Pressable, StyleSheet, Text } from 'react-native';
import { pixelFont, px } from '../design/pixel';
import { PixelBox } from './PixelBox';

/** Selectable pixel chip used for filters and form choices. */
export function PixelChip({ label, on, onPress, accent, small }: { label: string; on: boolean; onPress: () => void; accent: string; small?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={onPress}>
    <PixelBox t={2} depth={on ? 0 : 1} padding={small ? 2 : 3} fill={on ? accent : px.cream}>
      <Text style={[styles.t, small && { fontSize: 10 }, on && { color: '#FFFFFF' }]}>{label}</Text>
    </PixelBox>
  </Pressable>;
}
const styles = StyleSheet.create({ t: { fontFamily: pixelFont, fontSize: 11, letterSpacing: 0.5, color: px.ink, paddingHorizontal: 4 } });
