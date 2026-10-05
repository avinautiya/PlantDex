import { StyleSheet, Text, View } from 'react-native';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';

export const FIELD_CODE: string[] = [
  'Look, photograph, leave it. Never pick.',
  'Public land and trails only.',
  'Never eat a wild plant.',
  'Watch for poison ivy, spines, traffic.',
  'Only a map cell is stored, never GPS.',
  'Unsure? Say so. Honest beats high score.',
];

export function FieldCode() {
  return <View>{FIELD_CODE.map((t, i) => <View key={i} style={styles.row}><Text style={styles.n}>{i + 1}</Text><Text style={styles.t}>{t}</Text></View>)}</View>;
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginTop: 5 }, n: { fontFamily: pixelFont, fontSize: 13, color: px.coral, width: 14 }, t: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 17, color: px.ink, flex: 1 },
});
