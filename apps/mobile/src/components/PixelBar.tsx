import { View } from 'react-native';
import { px } from '../design/pixel';

/** Segmented XP-style progress bar. */
export function PixelBar({ value, color, segments = 16 }: { value: number; color: string; segments?: number }) {
  const lit = Math.round(value * segments);
  return (
    <View style={{ flexDirection: 'row', gap: 2, padding: 2, backgroundColor: px.ink }}>
      {Array.from({ length: segments }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 10, backgroundColor: i < lit ? color : '#4A4560' }}>
          {i < lit && <View style={{ height: 3, backgroundColor: 'rgba(255,255,255,0.4)' }} />}
        </View>
      ))}
    </View>
  );
}
