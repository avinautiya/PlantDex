import { StyleSheet, Text, View } from 'react-native';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';

export const FIELD_CODE: string[] = [
  'Look, photograph, leave it. Never pick, dig up or trample plants.',
  'Stay on public land and trails. Do not enter private property.',
  'Never eat a wild plant because an app said so. Some look-alikes are poisonous.',
  'Watch for hazards: poison ivy, spines, traffic, heat. Adults know where you are.',
  'Your exact location is never stored. Observations use a map cell, and exports are blurred by default.',
  'Be honest. Mark "not sure" when you are unsure. Good data beats a high score.',
];

export function FieldCode() {
  return <View>{FIELD_CODE.map((t, i) => <View key={i} style={styles.row}><Text style={styles.n}>{i + 1}</Text><Text style={styles.t}>{t}</Text></View>)}</View>;
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginTop: 5 }, n: { fontFamily: pixelFont, fontSize: 12, color: px.coral, width: 14 }, t: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 17, color: px.ink, flex: 1 },
});
