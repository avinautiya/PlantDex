import { useEffect, useState } from 'react';
import { Image, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { PixelBar } from '../../components/PixelBar';
import { PixelBox } from '../../components/PixelBox';
import { PixelIcon, type IconName } from '../../components/PixelIcon';
import { crispImage, pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { latLngToCell } from 'h3-js';
import { DexScreen } from '../dex/DexScreen';
import { GameProvider, useGame } from '../game/GameProvider';
import { H3_RES } from '../map/hexGrid';
import { ProfileScreen } from '../profile/ProfileScreen';
import { QuestsScreen } from '../quests/QuestsScreen';
import { MapWorld } from './MapWorld';
import { AVATARS, type AvatarId, PlayerAvatar } from './PlayerAvatar';
import { usePlayerMotion } from './usePlayerMotion';

const navItems: { label: string; icon: IconName }[] = [
  { label: 'MAP', icon: 'map' }, { label: 'DEX', icon: 'dex' }, { label: 'SKINS', icon: 'skins' }, { label: 'QUESTS', icon: 'quests' }, { label: 'PROFILE', icon: 'profile' },
];

const TOAST_COLOR = { good: '#7BD64F', warn: '#EBB838', info: '#F6EBC3' } as const;

function Toast() {
  const { toast, dismissToast } = useGame();
  useEffect(() => { if (!toast) return; const t = setTimeout(dismissToast, 4200); return () => clearTimeout(t); }, [toast, dismissToast]);
  if (!toast) return null;
  return <Pressable onPress={dismissToast} accessibilityRole="alert" style={styles.toastWrap}>
    <PixelBox t={2} depth={1} padding={4} fill={px.ink} border={TOAST_COLOR[toast.tone]}><Text style={[styles.toastText, { color: TOAST_COLOR[toast.tone] }]}>{toast.text}</Text></PixelBox>
  </Pressable>;
}

/** Owns the game store: the player's H3 cell decides which neighbourhood the territory model covers. */
export function ExplorationScreen() {
  const motion = usePlayerMotion();
  const originId = latLngToCell(motion.coordinate[1], motion.coordinate[0], H3_RES);
  return <GameProvider originId={originId}><Screen motion={motion} /></GameProvider>;
}

function Screen({ motion }: { motion: ReturnType<typeof usePlayerMotion> }) {
  const [avatarId, setAvatarId] = useState<AvatarId>('fox');
  const [activeNav, setActiveNav] = useState('MAP');
  const selected = AVATARS.find((a) => a.id === avatarId) ?? AVATARS[0];
  return <View style={styles.screen}>
    <MapWorld motion={motion} />
    <PlayerAvatar motion={motion} avatarId={avatarId} />
    {activeNav !== 'MAP' && activeNav !== 'SKINS' && <View style={styles.dexBackdrop} />}
    <SafeAreaView pointerEvents="box-none" style={styles.safe}>
      <View style={styles.topBar}>
        <PixelBox padding={6} style={styles.profileBox}>
          <View style={styles.profile}>
            <PixelBox t={2} depth={0} padding={0} fill={selected.accent + '33'}><View style={styles.portrait}><Image source={selected.source} resizeMethod="scale" style={[styles.portraitSheet, crispImage]} /></View></PixelBox>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>Rowan</Text>
              <Text style={styles.level}>LV 07 · TRAILBLAZER</Text>
              <View style={{ marginTop: 4 }}><PixelBar value={0.62} color={selected.accent} segments={12} /></View>
            </View>
          </View>
        </PixelBox>
        <PixelBox padding={6} fill={px.creamDeep}><View style={styles.weather}><PixelIcon name="sun" size={24} color={px.gold} /><Text style={styles.weatherText}>72°</Text></View></PixelBox>
      </View>
      <View style={styles.toastSlot} pointerEvents="box-none"><Toast /></View>
      <View style={styles.middle} pointerEvents="box-none">{activeNav === 'DEX' && <DexScreen accent={selected.accent} />}{activeNav === 'QUESTS' && <QuestsScreen accent={selected.accent} onShowMap={() => setActiveNav('MAP')} />}{activeNav === 'PROFILE' && <ProfileScreen accent={selected.accent} />}</View>
      <View>
        {activeNav === 'SKINS' && <PixelBox style={styles.gap} padding={8}>
          <View style={styles.rosterHead}><View><Text style={styles.eyebrow}>LAUNCH ROSTER</Text><Text style={styles.rosterTitle}>Choose your guide</Text></View><View style={styles.count}><Text style={styles.countText}>6</Text></View></View>
          <View style={styles.rosterGrid}>{AVATARS.map((a) => {
            const on = a.id === avatarId;
            return <Pressable key={a.id} accessibilityRole="button" accessibilityLabel={`Choose ${a.name}`} onPress={() => setAvatarId(a.id)} style={styles.choiceWrap}>
              <PixelBox t={2} depth={on ? 0 : 1} padding={2} fill={on ? a.accent : px.creamDeep} border={on ? px.ink : px.inkSoft}>
                <View style={styles.choice}><View style={styles.spriteFrame}><Image source={a.source} resizeMethod="scale" style={[styles.spriteSheet, crispImage]} /></View><Text numberOfLines={1} style={[styles.choiceName, on && { color: '#FFFFFF' }]}>{a.name.split(' ')[1]?.toUpperCase()}</Text></View>
              </PixelBox>
            </Pressable>;
          })}</View>
        </PixelBox>}
        <PixelBox style={styles.gap} padding={5} t={2}>
          <View style={styles.readout}>
            <Text numberOfLines={1} style={styles.eyebrow}>{selected.name.toUpperCase()}</Text>
            <View style={{ flex: 1 }}><PixelBar value={0.62} color={selected.accent} segments={14} /></View>
            <Text style={[styles.amount, { color: selected.accent }]}>62%</Text>
          </View>
        </PixelBox>
        <PixelBox padding={4} style={styles.navBox} fill={px.cream}>
          <View style={styles.nav}>{navItems.map((item) => {
            const on = item.label === activeNav;
            return <Pressable key={item.label} onPress={() => setActiveNav(item.label)} style={styles.navSlot}>
              {on ? <PixelBox t={2} depth={0} padding={4} fill={selected.accent} style={styles.navActive}><View style={styles.navItem}><PixelIcon name={item.icon} size={22} color="#FFFFFF" /><Text style={[styles.navText, { color: '#FFFFFF' }]}>{item.label}</Text></View></PixelBox>
                : <View style={styles.navItem}><PixelIcon name={item.icon} size={22} color={px.inkSoft} /><Text style={styles.navText}>{item.label}</Text></View>}
            </Pressable>;
          })}</View>
        </PixelBox>
      </View>
    </SafeAreaView>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 430, alignSelf: 'center', overflow: 'hidden', backgroundColor: '#9ED66B' },
  safe: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 12 },
  gap: { marginBottom: 6 }, toastSlot: { position: 'absolute', left: 14, right: 14, top: 86, zIndex: 5 }, toastWrap: {}, toastText: { fontFamily: pixelFont, fontSize: 11, letterSpacing: 0.3 }, middle: { flex: 1 }, dexBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#1F3A2B' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, paddingTop: 8 },
  profileBox: { flex: 1 }, profile: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  portrait: { width: 40, height: 40, overflow: 'hidden' }, portraitSheet: { position: 'absolute', width: 160, height: 80, left: 0, top: 0 },
  name: { fontFamily: pixelFont, fontSize: 17, color: px.ink, lineHeight: 18 }, level: { fontFamily: pixelFontRegular, fontSize: 10, letterSpacing: 0.6, color: px.inkSoft },
  weather: { width: 38, alignItems: 'center' }, weatherText: { fontFamily: pixelFont, fontSize: 13, color: px.ink, marginTop: 2 },
  eyebrow: { fontFamily: pixelFont, fontSize: 10, letterSpacing: 1, color: px.inkSoft }, cardTitle: { fontFamily: pixelFont, fontSize: 20, color: px.ink, marginTop: 1 },
  readout: { flexDirection: 'row', alignItems: 'center', gap: 8 }, amount: { fontFamily: pixelFont, fontSize: 16 }, progressTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  caption: { fontFamily: pixelFontRegular, fontSize: 12, color: px.inkSoft, marginTop: 7 },
  navBox: {}, nav: { flexDirection: 'row' }, navSlot: { flex: 1 }, navActive: { alignSelf: 'stretch' },
  navItem: { alignItems: 'center', gap: 3, paddingVertical: 4, paddingHorizontal: 2 }, navText: { fontFamily: pixelFont, fontSize: 9, letterSpacing: 0.4, color: px.inkSoft },
  rosterHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }, rosterTitle: { fontFamily: pixelFont, fontSize: 18, color: px.ink },
  count: { width: 26, height: 26, backgroundColor: px.ink, alignItems: 'center', justifyContent: 'center' }, countText: { fontFamily: pixelFont, fontSize: 14, color: px.gold },
  rosterGrid: { flexDirection: 'row', gap: 4 }, choiceWrap: { flex: 1 },
  choice: { alignItems: 'center' }, spriteFrame: { width: 36, height: 36, overflow: 'hidden' }, spriteSheet: { position: 'absolute', width: 144, height: 72, left: 0, top: 0 },
  choiceName: { fontFamily: pixelFont, fontSize: 8, color: px.ink, marginTop: 2 },
});
