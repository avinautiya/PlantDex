import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { PixelBox } from '../../components/PixelBox';
import { crispSvg, pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { tileAt, type GameMap } from './maps';
import type { Step } from './objective';
import { Btn } from './Overlays';

/** Flat colour per tile so the whole map reads at a glance. */
const TILE_COLOR: Record<string, string> = {
  '#': '#3F7A44', '~': '#58B4E0', '=': '#D9A86A', E: '#F5B83D', ',': '#6FA84A', '.': '#A9D77A', F: '#E9A0C0', H: '#B5563A', D: '#7A4B2A', d: '#7A4B2A',
  W: '#5E5D70', k: '#7A5A30', f: '#C9A16B', r: '#B5483B', T: '#A3622F', J: '#5E8A36', b: '#8A889C', v: '#2E5E32', w: '#E07AA5', R: '#9A97A8',
  S: '#C98F4E', C: '#F5B83D', c: '#8C6A3F', B: '#4C9A4A', L: '#7A4B2A', Y: '#E8C65A', Z: '#F58A3D', N: '#3A3A4A', O: '#8A889C', U: '#B5483B', P: '#9A97A8', X: '#4B4A5C',
};

export type Dot = { x: number; y: number; color: string; big?: boolean };
export const DOT = { you: '#FFFFFF', goal: '#F5B83D', item: '#58C8F5', blight: '#E0533F', native: '#3FD07A', person: '#F4E8C4', trainer: '#FF9A3D' } as const;

/** Full-map view with what matters marked, plus the chapter checklist. Opened from the HUD. */
export function MiniMap({ map, opened, dots, checklist, accent, onClose }: { map: GameMap; opened: ReadonlySet<string>; dots: Dot[]; checklist: { title: string; steps: Step[] } | null; accent: string; onClose: () => void }) {
  const cell = Math.max(5, Math.min(12, Math.floor(300 / map.w), Math.floor(330 / map.h)));
  const runs = useMemo(() => {
    const out: { x: number; y: number; w: number; c: string }[] = [];
    for (let y = 0; y < map.h; y++) {
      let x = 0;
      while (x < map.w) {
        const c = TILE_COLOR[tileAt(map, x, y, opened)] ?? '#A9D77A';
        let e = x + 1;
        while (e < map.w && (TILE_COLOR[tileAt(map, e, y, opened)] ?? '#A9D77A') === c) e++;
        out.push({ x, y, w: e - x, c }); x = e;
      }
    }
    return out;
  }, [map, opened]);
  return (
    <View style={s.scrim}>
      <PixelBox padding={8}>
        <ScrollView style={{ maxHeight: 620 }} showsVerticalScrollIndicator={false}>
          <Text style={s.title}>{map.name}</Text>
          <View style={{ alignItems: 'center', marginTop: 6 }}>
            <Svg width={map.w * cell} height={map.h * cell} style={crispSvg}>
              {runs.map((r, i) => <Rect key={i} x={r.x * cell} y={r.y * cell} width={r.w * cell} height={cell} fill={r.c} />)}
              {dots.map((d, i) => {
                const sz = d.big ? cell + 4 : Math.max(5, cell - 2);
                return <Rect key={`d${i}`} x={d.x * cell + cell / 2 - sz / 2} y={d.y * cell + cell / 2 - sz / 2} width={sz} height={sz} fill={d.color} stroke="#14231B" strokeWidth={2} />;
              })}
            </Svg>
          </View>
          <View style={s.legend}>
            {([['YOU', DOT.you], ['GOAL', DOT.goal], ['ITEM', DOT.item], ['BLIGHT', DOT.blight], ['NATIVE', DOT.native], ['TRAINER', DOT.trainer]] as const).map(([l, c]) => (
              <View key={l} style={s.key}><View style={[s.swatch, { backgroundColor: c }]} /><Text style={s.keyText}>{l}</Text></View>
            ))}
          </View>
          {checklist && <View style={{ marginTop: 8 }}>
            <Text style={s.eyebrow}>{checklist.title}</Text>
            {checklist.steps.map((st, i) => (
              <View key={i} style={s.step}>
                <View style={[s.box, st.done && { backgroundColor: accent }]}>{st.done && <View style={s.tick} />}</View>
                <Text style={[s.stepText, st.done && s.done]}>{st.text}</Text>
              </View>
            ))}
          </View>}
        </ScrollView>
        <View style={{ marginTop: 8 }}><Btn label="CLOSE MAP" onPress={onClose} fill={accent} /></View>
      </PixelBox>
    </View>
  );
}

const s = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(14,27,19,0.82)', justifyContent: 'center', padding: 6, zIndex: 12 },
  title: { fontFamily: pixelFont, fontSize: 18, color: px.ink, textAlign: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 8 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 4 }, swatch: { width: 12, height: 12, borderWidth: 2, borderColor: px.ink }, keyText: { fontFamily: pixelFont, fontSize: 12, color: px.ink },
  eyebrow: { fontFamily: pixelFont, fontSize: 14, color: px.inkSoft, marginBottom: 4 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  box: { width: 18, height: 18, borderWidth: 2, borderColor: px.ink, backgroundColor: '#FFF8E6', alignItems: 'center', justifyContent: 'center' },
  tick: { width: 8, height: 8, backgroundColor: '#FFFFFF' },
  stepText: { flex: 1, fontFamily: pixelFontRegular, fontSize: 15, lineHeight: 19, color: px.ink }, done: { color: px.inkSoft, textDecorationLine: 'line-through' },
});
