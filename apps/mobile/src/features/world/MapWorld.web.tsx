import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Rect } from 'react-native-svg';
import { PixelBox } from '../../components/PixelBox';
import { PixelIcon } from '../../components/PixelIcon';
import { crispSvg, px } from '../../design/pixel';
import { SPARKLE_SPRITE, WORLD_H, WORLD_W, buildWorld, type Rect as R } from './pixelWorld';
import type { PlayerMotion } from './usePlayerMotion.native';

const draw = (rects: R[], prefix: string) => rects.map((r, i) => <Rect key={`${prefix}${i}`} x={r.x} y={r.y} width={r.w} height={r.h} fill={r.fill} />);
const sparkle = SPARKLE_SPRITE({ Y: px.gold, W: '#FFFFFF' });

export function MapWorld({ motion: _motion }: { motion: PlayerMotion }) {
  const world = useMemo(() => buildWorld('woodland'), []);
  const ground = useMemo(() => draw(world.ground, 'g'), [world]);
  const props = useMemo(() => draw(world.props, 'p'), [world]);
  const glints = useMemo(() => [draw(world.water[0], 'a'), draw(world.water[1], 'b')], [world]);
  const [tick, setTick] = useState(0);
  useEffect(() => { const timer = setInterval(() => setTick((t) => t + 1), 650); return () => clearInterval(timer); }, []);
  return <View style={styles.world}>
    <Svg style={[StyleSheet.absoluteFill, crispSvg]} viewBox={`0 0 ${WORLD_W} ${WORLD_H}`} preserveAspectRatio="xMidYMid slice">
      <G>{ground}</G>
      <G>{glints[tick % 2]}</G>
      <G>{props}</G>
      {world.sparkles.map((s, i) => <G key={i} transform={`translate(${s.x} ${s.y + ((tick + i) % 2 ? -4 : 0)})`}>{draw(sparkle, 's')}</G>)}
    </Svg>
    <View style={styles.locate}><PixelBox padding={5} fill={px.cream}><PixelIcon name="locate" size={22} color={px.ink} /></PixelBox></View>
  </View>;
}

const styles = StyleSheet.create({ world: { ...StyleSheet.absoluteFill, backgroundColor: '#9ED66B' }, locate: { position: 'absolute', right: 14, top: 118 } });
