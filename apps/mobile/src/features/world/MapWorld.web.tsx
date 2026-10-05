import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import type { PlayerMotion } from './usePlayerMotion.native';

const trees = [[46, 122, 16], [92, 254, 13], [334, 188, 19], [306, 432, 14], [67, 531, 18], [354, 642, 14], [164, 680, 15]] as const;

export function MapWorld({ motion: _motion }: { motion: PlayerMotion }) {
  return <View style={styles.world}>
    <Svg style={StyleSheet.absoluteFill} viewBox="0 0 390 760" preserveAspectRatio="xMidYMid slice">
      <Rect width="390" height="760" fill="#BFE4AE" />
      <Path d="M0 0 H390 V190 C300 220 230 178 125 204 C72 218 34 241 0 235 Z" fill="#D5EDBB" />
      <Path d="M0 258 C76 215 155 251 228 284 C289 311 343 287 390 255 V490 C322 532 235 494 159 519 C95 540 41 518 0 552 Z" fill="#A8D5A2" />
      <Path d="M0 568 C92 530 157 576 239 559 C300 546 340 514 390 528 V760 H0 Z" fill="#D5EBAA" />
      <Path d="M-20 170 C65 103 143 195 222 161 C300 127 345 86 420 118" stroke="#82C1D0" strokeWidth="15" fill="none" opacity="0.92" /><Path d="M-20 170 C65 103 143 195 222 161 C300 127 345 86 420 118" stroke="#D4F5F0" strokeWidth="4" fill="none" opacity="0.72" />
      <Path d="M-30 625 C75 520 139 608 205 572 C273 534 311 403 424 391" stroke="#FFFCE7" strokeWidth="19" fill="none" /><Path d="M-30 625 C75 520 139 608 205 572 C273 534 311 403 424 391" stroke="#6E9F7A" strokeWidth="6" fill="none" />
      <Path d="M56 -15 C91 154 144 259 157 371 C170 483 212 650 270 778" stroke="#FFFCE7" strokeWidth="14" fill="none" /><Path d="M56 -15 C91 154 144 259 157 371 C170 483 212 650 270 778" stroke="#789C78" strokeWidth="4" fill="none" />
      {[112, 179, 245, 312, 379, 446, 513, 580, 647].map((y) => <Path key={y} d={`M-20 ${y} C94 ${y - 38} 225 ${y + 31} 418 ${y - 36}`} stroke="#78A46B" strokeWidth="1" opacity="0.32" fill="none" />)}
      {trees.map(([cx, cy, r]) => <G key={`${cx}${cy}`}><Circle cx={cx} cy={cy} r={r + 5} fill="#8FCB82" opacity="0.34" /><Circle cx={cx} cy={cy} r={r} fill="#58976F" /><Circle cx={cx - 4} cy={cy - 5} r={r * 0.54} fill="#76B978" opacity="0.86" /></G>)}
      <Circle cx="195" cy="380" r="112" fill="#EBF5D4" opacity="0.18" /><Circle cx="195" cy="380" r="74" fill="#CDEBC2" opacity="0.32" />
      <Line x1="0" y1="48" x2="390" y2="48" stroke="#579F79" strokeWidth="1" opacity="0.24" /><Line x1="0" y1="708" x2="390" y2="708" stroke="#579F79" strokeWidth="1" opacity="0.24" />
    </Svg>
    <View style={styles.locate}><View style={styles.locateRing}><View style={styles.locateDot} /></View></View>
  </View>;
}

const styles = StyleSheet.create({ world: { ...StyleSheet.absoluteFill, backgroundColor: '#BFE4AE' }, locate: { position: 'absolute', right: 17, top: 116, width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,252,0.94)', alignItems: 'center', justifyContent: 'center', shadowColor: '#3D695B', shadowOpacity: 0.14, shadowRadius: 9, shadowOffset: { width: 0, height: 3 } }, locateRing: { width: 17, height: 17, borderRadius: 9, borderWidth: 2, borderColor: '#5BA47F', alignItems: 'center', justifyContent: 'center' }, locateDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#5BA47F' } });
