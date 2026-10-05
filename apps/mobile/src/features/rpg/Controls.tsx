import { useEffect, useRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { PixelBox } from '../../components/PixelBox';
import { pixelFont, px } from '../../design/pixel';
import type { Dir } from './types';

/** Drawn, not typed: some arrow characters render as emoji on iOS. */
const ROT: Record<Dir, number> = { right: 0, down: 90, left: 180, up: 270 };
const Arrow = ({ d }: { d: Dir }) => <Svg width={18} height={18} viewBox="-9 -9 18 18" style={{ transform: [{ rotate: `${ROT[d]}deg` }] }}><Polygon points="8,0 -6,-7 -6,7" fill={px.ink} /></Svg>;

/** Hold a direction to keep walking. */
export function DPad({ onMove, disabled }: { onMove: (d: Dir) => void; disabled?: boolean }) {
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => { if (timer.current) { clearInterval(timer.current); timer.current = null; } };
  useEffect(() => stop, []);
  const start = (d: Dir) => { stop(); onMove(d); timer.current = setInterval(() => onMove(d), 150); };
  const key = (d: Dir, style: object) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`Move ${d}`} disabled={disabled} onPressIn={() => start(d)} onPressOut={stop} style={[styles.key, style]}>
      <PixelBox t={2} depth={1} padding={0} fill={px.cream}><View style={styles.keyInner}><Arrow d={d} /></View></PixelBox>
    </Pressable>
  );
  return (
    <View style={styles.pad}>
      {key('up', { left: K, top: 0 })}{key('left', { left: 0, top: K })}{key('right', { left: K * 2, top: K })}{key('down', { left: K, top: K * 2 })}
    </View>
  );
}

export function ActionButton({ label, onPress, fill }: { label: string; onPress: () => void; fill: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
      <PixelBox t={2} depth={1} padding={0} fill={fill}><View style={styles.action}><Text style={styles.actionText}>{label}</Text></View></PixelBox>
    </Pressable>
  );
}

/** Arrow keys / WASD move, Enter / Space / E interact, Escape / M open the menu (web). */
export function useKeyboard(handlers: { move: (d: Dir) => void; act: () => void; menu: () => void }) {
  const h = useRef(handlers);
  useEffect(() => { h.current = handlers; });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const map: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      const dir = map[e.key];
      if (dir) { e.preventDefault(); h.current.move(dir); }
      else if (e.key === 'Enter' || e.key === ' ' || e.key === 'e') { e.preventDefault(); h.current.act(); }
      else if (e.key === 'Escape' || e.key === 'm') h.current.menu();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

const K = 56;
const styles = StyleSheet.create({
  pad: { width: K * 3, height: K * 3 }, key: { position: 'absolute', width: K, height: K },
  keyInner: { width: K - 8, height: K - 8, alignItems: 'center', justifyContent: 'center' },
  action: { width: 76, height: 76, alignItems: 'center', justifyContent: 'center' }, actionText: { fontFamily: pixelFont, fontSize: 24, color: '#FFFFFF' },
});
