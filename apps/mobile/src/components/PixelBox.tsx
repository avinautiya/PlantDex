import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { px } from '../design/pixel';

type Props = {
  children?: ReactNode;
  fill?: string;
  border?: string;
  /** Border thickness = one "art pixel". */
  t?: number;
  /** Hard drop-shadow depth in art pixels (0 = flat). */
  depth?: number;
  style?: StyleProp<ViewStyle>;
  padding?: number;
};

/**
 * Notched-corner pixel panel built from overlapping rectangles, so it looks the
 * same on iOS, Android and web (no radii, no blur). Children sit in the padded body.
 */
export function PixelBox({ children, fill = px.cream, border = px.ink, t = 3, depth = 1, style, padding = 10 }: Props) {
  const d = depth * t;
  const cross = (color: string, inset: number, top: number, bottom: number) => (
    <>
      <View pointerEvents="none" style={[styles.abs, { left: 0, right: 0, top: top + inset, bottom: bottom + inset, backgroundColor: color }]} />
      <View pointerEvents="none" style={[styles.abs, { top: top, bottom: bottom, left: inset, right: inset, backgroundColor: color }]} />
    </>
  );
  return (
    <View style={[{ paddingBottom: d }, style]}>
      <View>
        {d > 0 && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { top: d, bottom: -d }]}>{cross(px.shadow, t, 0, 0)}</View>}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>{cross(border, t, 0, 0)}</View>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { margin: t }]}>{cross(fill, t, 0, 0)}</View>
        <View style={{ padding: padding + t }}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ abs: { position: 'absolute' } });
