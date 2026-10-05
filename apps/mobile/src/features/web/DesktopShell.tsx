import type { ReactNode } from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { pixelFont, pixelFontRegular } from '../../design/pixel';

/**
 * Sizing for browsers. Phones fill the screen. Windows at least 1000 x 480 get the desktop layout (the game draws its own
 * side panels and stage), shown here edge to edge with a thin border. Anything between (tablets, small windows) is a
 * centred column that the game limits to 560 px wide.
 */
export function DesktopShell({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  if (Platform.OS !== 'web') return <>{children}</>;
  // a phone held sideways (or a very short window) is too small for the game: ask for a turn rather than showing a cramped screen
  if (width > height && height < 480) return <View style={s.rotate}><Text style={s.rotateTitle}>TURN YOUR PHONE</Text><Text style={s.rotateText}>PlantDex plays best upright. On a computer, make the window taller.</Text></View>;
  if (width >= 1000 && height >= 480) return <View style={s.stage}><View style={s.frame}>{children}</View></View>;
  return <View style={s.plain}>{children}</View>;
}

const s = StyleSheet.create({
  stage: { flex: 1, backgroundColor: '#0F1D15', padding: 10 },
  frame: { flex: 1, overflow: 'hidden', borderWidth: 4, borderColor: '#0F1D15', backgroundColor: '#9ED66B' },
  plain: { flex: 1, backgroundColor: '#1F3A2B' },
  rotate: { flex: 1, backgroundColor: '#1F3A2B', alignItems: 'center', justifyContent: 'center', padding: 24 },
  rotateTitle: { fontFamily: pixelFont, fontSize: 26, color: '#FFF3D2' }, rotateText: { fontFamily: pixelFontRegular, fontSize: 16, color: '#C9E3CF', marginTop: 8 },
});
