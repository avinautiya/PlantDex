import { StyleSheet, Text, View } from 'react-native';
import { colors, type } from '../design/tokens';

export function HexBadge({ label, tint = colors.solar }: { label: string; tint?: string }) {
  return <View style={[styles.badge, { borderColor: tint }]}><View style={[styles.dot, { backgroundColor: tint }]} /><Text style={styles.text}>{label}</Text></View>;
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderWidth: 1, paddingHorizontal: 9, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(251,249,236,0.92)' },
  dot: { width: 6, height: 6, borderRadius: 3 },
  text: { ...type.fieldLabel, color: colors.ink, letterSpacing: 0.4 },
});
