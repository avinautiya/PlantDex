import { useEffect, useRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { PixelBox } from '../../components/PixelBox';
import { pixelFont, px } from '../../design/pixel';
import type { Dir } from './types';

const ARROW: Record<Dir, string> = { up: '▲', down: '▼', left: '◀', right: '▶' };

/** Hold a direction to keep walking. */
export function DPad({ onMove, disabled }: { onMove: (d: Dir) => void; disabled?: boolean }) {
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => { if (timer.current) { clearInterval(timer.current); timer.current = null; } };
  useEffect(() => stop, []);
  const start = (d: Dir) => { stop(); onMove(d); timer.current = setInterval(() => onMove(d), 150); };
  const key = (d: Dir, style: object) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`Move ${d}`} disabled={disabled} onPressIn={() => start(d)} onPressOut={stop} style={[styles.key, style]}>
      <PixelBox t={2} depth={1} padding={0} fill={px.cream}><View style={styles.keyInner}><Text style={styles.arrow}>{ARROW[d]}</Text></View></PixelBox>
    </Pressable>
  );
  return (
    <View style={styles.pad}>
      {key('up', { left: 46, top: 0 })}{key('left', { left: 0, top: 46 })}{key('right', { left: 92, top: 46 })}{key('down', { left: 46, top: 92 })}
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

const styles = StyleSheet.create({
  pad: { width: 138, height: 138 }, key: { position: 'absolute', width: 46, height: 46 },
  keyInner: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }, arrow: { fontFamily: pixelFont, fontSize: 16, color: px.ink },
  action: { width: 60, height: 52, alignItems: 'center', justifyContent: 'center' }, actionText: { fontFamily: pixelFont, fontSize: 14, color: '#FFFFFF' },
});
