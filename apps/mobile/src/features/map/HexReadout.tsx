import { StyleSheet, Text, View } from 'react-native';
import { PixelBox } from '../../components/PixelBox';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';
import type { HexCellProperties } from '../../types/world';

const TITLE: Record<HexCellProperties['state'], string> = { unexplored: 'UNEXPLORED BLOCK', explored: 'OPEN BLOCK', self: 'YOUR BLOCK', other: 'RIVAL BLOCK', contested: 'CONTESTED' };
const COLOR: Record<HexCellProperties['state'], string> = { unexplored: px.inkSoft, explored: px.ink, self: '#2F8A4A', other: '#C0392B', contested: '#C98A1B' };

/** What you need to know about the tapped block, in plain words, plus what to do about it. */
function hint(c: HexCellProperties): string {
  if (c.fog) return 'Walk here to reveal it.';
  if (c.state === 'self') return 'Keep logging here to hold it.';
  if (c.state === 'other') return `Log plants here to beat ${c.rivalName ?? 'them'}.`;
  if (c.state === 'contested') return 'Close race. One more log could win it.';
  return 'Log a plant here to claim it.';
}

export function HexReadout({ cell, top }: { cell: HexCellProperties; top?: number }) {
  return <View pointerEvents="none" style={[styles.wrap, top !== undefined && { top }]}>
    <PixelBox t={2} depth={1} padding={6} fill={px.cream}>
      <Text style={[styles.state, { color: COLOR[cell.state] }]}>{TITLE[cell.state]}{cell.quest ? ' · QUEST' : ''}</Text>
      <Text style={styles.row}>YOU {cell.mine} PTS{cell.rivalName ? ` · ${cell.rivalName.toUpperCase()} ${cell.rivalPts}` : ''}</Text>
      {!cell.fog && <Text style={styles.row}>{cell.discoveries} {cell.discoveries === 1 ? 'FIND' : 'FINDS'} · VARIETY {String(cell.biodiversity)}</Text>}
      <View style={styles.rule} />
      <Text style={styles.hint}>{hint(cell)}</Text>
    </PixelBox>
  </View>;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, top: 160, maxWidth: 230 },
  state: { fontFamily: pixelFont, fontSize: 15 },
  row: { fontFamily: pixelFont, fontSize: 13, letterSpacing: 0.4, color: px.ink, marginTop: 2 },
  rule: { height: 2, backgroundColor: px.ink, opacity: 0.2, marginVertical: 4 },
  hint: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 16, color: px.ink },
});
