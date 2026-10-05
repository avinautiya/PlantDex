import { StyleSheet, Text, View } from 'react-native';
import { PixelBox } from '../../components/PixelBox';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';
import type { HexCellProperties } from '../../types/world';

const LABEL: Record<HexCellProperties['state'], string> = { unexplored: 'UNRESOLVED', explored: 'RESOLVED', self: 'HELD', other: 'RIVAL HELD', contested: 'CONTESTED' };

/** Compact technical readout for the selected cell: the only RN element tied to map selection. */
export function HexReadout({ cell }: { cell: HexCellProperties }) {
  return <View pointerEvents="none" style={styles.wrap}>
    <PixelBox t={2} depth={1} padding={4} fill={px.cream}>
      <Text style={styles.id}>CELL {cell.id.slice(-5).toUpperCase()}{cell.quest ? ' · QUEST' : ''}</Text>
      <Text style={styles.state}>{LABEL[cell.state]}</Text>
      <View style={styles.rule} />
      <Text style={styles.row}>YOU {cell.mine}{cell.rivalName ? `   ${cell.rivalName.toUpperCase()} ${cell.rivalPts}` : ''}</Text>
      <Text style={styles.row}>BIO {cell.fog ? '--' : String(cell.biodiversity).padStart(2, '0')}   FINDS {cell.fog ? '--' : cell.discoveries}</Text>
    </PixelBox>
  </View>;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, top: 112 },
  id: { fontFamily: pixelFontRegular, fontSize: 10, letterSpacing: 1, color: px.inkSoft },
  state: { fontFamily: pixelFont, fontSize: 13, color: px.ink, marginTop: 1 },
  rule: { height: 2, backgroundColor: px.ink, opacity: 0.25, marginVertical: 3 },
  row: { fontFamily: pixelFontRegular, fontSize: 10, letterSpacing: 0.6, color: px.ink },
});
