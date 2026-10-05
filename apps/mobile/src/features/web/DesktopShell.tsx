import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { PixelBox } from '../../components/PixelBox';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';

const KEYS: [string, string][] = [['1 - 5', 'Map, Dex, Scan, Quests, Profile'], ['T', 'Real world / Adventure'], ['Arrows or WASD', 'Walk (Adventure)'], ['Enter or E', 'Talk, search, open'], ['M or Esc', 'Menu, close'], ['Mouse', 'Tap everything, drag the map']];
const TIPS = ['Allow location to see plants recorded around you.', 'Strong evidence confirms your logs at once: tick field marks and add a photo.', 'Open your daily chest in Profile.', 'Progress saves in this browser. Back it up in Profile.'];

const Row = ({ k, v }: { k: string; v: string }) => <View style={s.row}><View style={s.key}><Text style={s.keyText}>{k}</Text></View><Text style={s.val}>{v}</Text></View>;

/**
 * On a wide screen the game sits in a phone-sized frame with the controls beside it; on a phone it fills the screen.
 * The game itself is the same code on every device.
 */
export function DesktopShell({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  if (Platform.OS !== 'web' || width < 900) return <>{children}</>;
  const frameH = Math.max(560, Math.min(height - 28, 940));
  const sides = width >= 1180;
  return (
    <View style={s.stage}>
      <View style={s.wrap}>
        {sides && <View style={s.side}>
          <Link href="/" style={s.logoLink}><Text style={s.logo}>PLANTDEX</Text></Link>
          <PixelBox padding={10} style={{ marginTop: 14 }}>
            <Text style={s.head}>HOW TO PLAY</Text>
            <Text style={s.body}>Walk your real neighbourhood, find plants, and log them. Switch to Adventure to befriend natives and save Greenwood.</Text>
            {TIPS.map((t) => <Text key={t} style={s.tip}>- {t}</Text>)}
          </PixelBox>
        </View>}
        <View style={[s.frame, { height: frameH }]}>{children}</View>
        {sides && <View style={s.side}>
          <PixelBox padding={10}>
            <Text style={s.head}>KEYBOARD</Text>
            {KEYS.map(([k, v]) => <Row key={k} k={k} v={v} />)}
          </PixelBox>
          <Text style={s.credit}>Plant data and photos: iNaturalist community. Wind: Open-Meteo. Map: OpenFreeMap and OpenStreetMap.</Text>
        </View>}
      </View>
      {!sides && <Link href="/" style={s.backLink}><Text style={s.back}>HOME</Text></Link>}
    </View>
  );
}

const s = StyleSheet.create({
  stage: { flex: 1, backgroundColor: '#1F3A2B', alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', alignItems: 'flex-start', gap: 28 },
  frame: { width: 430, overflow: 'hidden', borderWidth: 4, borderColor: '#0F1D15', backgroundColor: '#9ED66B', position: 'relative' },
  side: { width: 270, paddingTop: 6 },
  logoLink: { textDecorationLine: 'none' as const }, logo: { fontFamily: pixelFont, fontSize: 34, color: '#FFF3D2', textShadowColor: '#0F1D15', textShadowOffset: { width: 3, height: 3 }, textShadowRadius: 0, letterSpacing: 2 },
  head: { fontFamily: pixelFont, fontSize: 16, color: px.ink, marginBottom: 6 },
  body: { fontFamily: pixelFontRegular, fontSize: 15, lineHeight: 20, color: px.ink }, tip: { fontFamily: pixelFontRegular, fontSize: 14, lineHeight: 18, color: px.inkSoft, marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 7 }, key: { minWidth: 82, paddingHorizontal: 6, paddingVertical: 3, backgroundColor: '#FFF8E6', borderWidth: 2, borderColor: px.ink },
  keyText: { fontFamily: pixelFont, fontSize: 12, color: px.ink, textAlign: 'center' }, val: { flex: 1, fontFamily: pixelFontRegular, fontSize: 14, lineHeight: 17, color: px.ink },
  credit: { fontFamily: pixelFontRegular, fontSize: 12, lineHeight: 16, color: '#9DB8A5', marginTop: 12 },
  backLink: { position: 'absolute', top: 14, left: 16, textDecorationLine: 'none' as const }, back: { fontFamily: pixelFont, fontSize: 16, color: '#FFF3D2' },
});
