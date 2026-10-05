import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';

/**
 * Wind made visible: thin streaks and the odd leaf blowing across the screen.
 * `fromDeg` is where the wind comes from (0 = north, like a weather report); things blow the other way.
 * Purely decorative and touch-transparent.
 */
export function WindLayer({ fromDeg, strength }: { fromDeg: number; strength: number }) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const span = Math.ceil(Math.hypot(size.w, size.h));
  const count = Math.round(7 + strength * 14);
  const items = useMemo(() => Array.from({ length: count }, (_, i) => ({ i, leaf: i % 4 === 3, y: ((i * 0.618) % 1) * span, len: 26 + ((i * 37) % 40), delay: (i * 397) % 2600 })), [count, span]);
  // a streak moving +x on screen points east; rotate so it travels toward (from + 180)
  const rotate = `${fromDeg + 180 - 90}deg`;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {span > 0 && <View style={[s.field, { width: span, height: span, left: (size.w - span) / 2, top: (size.h - span) / 2, transform: [{ rotate }] }]}>
        {items.map((it) => <Gust key={it.i} span={span} strength={strength} {...it} />)}
      </View>}
    </View>
  );
}

function Gust({ span, strength, y, len, delay, leaf, i }: { span: number; strength: number; y: number; len: number; delay: number; leaf: boolean; i: number }) {
  const v = useSharedValue(0);
  const duration = Math.round((leaf ? 5200 : 3400) - strength * (leaf ? 2200 : 1900) + (i % 3) * 250);
  useEffect(() => { v.value = withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1, false)); }, [v, delay, duration]);
  const st = useAnimatedStyle(() => {
    const fade = v.value < 0.15 ? v.value / 0.15 : v.value > 0.85 ? (1 - v.value) / 0.15 : 1;
    const wobble = leaf ? Math.sin(v.value * Math.PI * 6) * 10 : 0;
    return { opacity: fade * (leaf ? 0.95 : 0.45 + strength * 0.4), transform: [{ translateX: -len + v.value * (span + len) }, { translateY: wobble }, { rotate: leaf ? `${v.value * 720}deg` : '0deg' }] };
  });
  return <Animated.View style={[s.abs, { top: y }, leaf ? s.leaf : [s.streak, { width: len }], st]} />;
}

const s = StyleSheet.create({
  field: { position: 'absolute' }, abs: { position: 'absolute', left: 0 },
  streak: { height: 3, backgroundColor: '#FFFFFF', borderRadius: 2 },
  leaf: { width: 6, height: 4, backgroundColor: '#6FA84A', borderWidth: 1, borderColor: '#2E5E32' },
});
