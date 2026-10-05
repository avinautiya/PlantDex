import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, type } from '../design/tokens';

export function TechnicalReadout({ label, value, accent = colors.paper }: { label: string; value: string; accent?: string }) {
  return <View style={styles.item}><Text style={styles.label}>{label}</Text><Text style={[styles.value, { color: accent }]}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  item: { gap: spacing.xxs },
  label: { ...type.fieldLabel, color: 'rgba(251,249,236,0.64)' },
  value: { ...type.readout },
});
