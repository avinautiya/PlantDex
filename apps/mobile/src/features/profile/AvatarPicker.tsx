import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { PixelBox } from '../../components/PixelBox';
import { crispImage, pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { AVATARS, type AvatarId } from '../world/PlayerAvatar';

/** The launch roster (moved from the old SKINS tab into Profile). */
export function AvatarPicker({ avatarId, onPick }: { avatarId: AvatarId; onPick: (id: AvatarId) => void }) {
  return <View>
    <Text style={styles.eyebrow}>YOUR GUIDE</Text>
    <View style={styles.grid}>{AVATARS.map((a) => {
      const on = a.id === avatarId;
      return <Pressable key={a.id} accessibilityRole="button" accessibilityLabel={`Choose ${a.name}`} onPress={() => onPick(a.id)} style={styles.wrap}>
        <PixelBox t={2} depth={on ? 0 : 1} padding={2} fill={on ? a.accent : px.creamDeep} border={on ? px.ink : px.inkSoft}>
          <View style={styles.choice}><View style={styles.frame}><Image source={a.source} resizeMethod="scale" style={[styles.sheet, crispImage]} /></View><Text numberOfLines={1} style={[styles.name, on && { color: '#FFFFFF' }]}>{a.name.split(' ')[1]?.toUpperCase()}</Text></View>
        </PixelBox>
      </Pressable>;
    })}</View>
  </View>;
}
const styles = StyleSheet.create({
  eyebrow: { fontFamily: pixelFontRegular, fontSize: 12, letterSpacing: 1, color: px.inkSoft, marginBottom: 4 }, grid: { flexDirection: 'row', gap: 4 }, wrap: { flex: 1 },
  choice: { alignItems: 'center' }, frame: { width: 36, height: 36, overflow: 'hidden' }, sheet: { position: 'absolute', width: 144, height: 72, left: 0, top: 0 }, name: { fontFamily: pixelFont, fontSize: 10, color: px.ink, marginTop: 2 },
});
