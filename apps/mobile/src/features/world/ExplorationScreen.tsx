import { useEffect, useState } from 'react';
import { Image, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { PixelBar } from '../../components/PixelBar';
import { PixelBox } from '../../components/PixelBox';
import { PixelIcon, type IconName } from '../../components/PixelIcon';
import { crispImage, pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { latLngToCell } from 'h3-js';
import { AdventureScreen } from '../rpg/AdventureScreen';
import { DexScreen } from '../dex/DexScreen';
import { PixelChip } from '../../components/PixelChip';
import { GameProvider, useGame } from '../game/GameProvider';
import { H3_RES } from '../map/hexGrid';
import { ProfileScreen } from '../profile/ProfileScreen';
import { RanksScreen } from '../profile/RanksScreen';
import { ScanScreen } from '../scan/ScanScreen';
import { QuestsScreen } from '../quests/QuestsScreen';
import { MapWorld } from './MapWorld';
import { AVATARS, type AvatarId, PlayerAvatar } from './PlayerAvatar';
import { usePlayerMotion } from './usePlayerMotion';

const navItems: { label: string; icon: IconName }[] = [
  { label: 'MAP', icon: 'map' }, { label: 'DEX', icon: 'dex' }, { label: 'SCAN', icon: 'scan' }, { label: 'QUESTS', icon: 'quests' }, { label: 'PROFILE', icon: 'profile' },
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
  return <GameProvider originId={originId} liveLocation={motion.isLive}><Screen motion={motion} /></GameProvider>;
}

function Screen({ motion }: { motion: ReturnType<typeof usePlayerMotion> }) {
  const [avatarId, setAvatarId] = useState<AvatarId>('fox');
  const [activeNav, setActiveNav] = useState('MAP');
  const [mode, setMode] = useState<'field' | 'adventure'>('field');
  const { leaderboard } = useGame();
  const rank = leaderboard.findIndex((r) => r.isMe) + 1;
  const selected = AVATARS.find((a) => a.id === avatarId) ?? AVATARS[0];
  return <View style={styles.screen}>
    <MapWorld motion={motion} />
    <PlayerAvatar motion={motion} avatarId={avatarId} />
    {(activeNav !== 'MAP' || mode === 'adventure') && <View style={styles.dexBackdrop} />}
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
        <Pressable accessibilityRole="button" accessibilityLabel={`Leaderboard, rank ${rank}`} onPress={() => setActiveNav('RANKS')}>
          <PixelBox padding={6} fill={activeNav === 'RANKS' ? selected.accent : px.gold}>
            <View style={styles.trophy}><PixelIcon name="trophy" size={24} color={activeNav === 'RANKS' ? '#FFFFFF' : px.ink} /><Text style={[styles.trophyText, activeNav === 'RANKS' && { color: '#FFFFFF' }]}>#{rank}</Text></View>
          </PixelBox>
        </Pressable>
      </View>
      <View style={styles.toastSlot} pointerEvents="box-none"><Toast /></View>
      <View style={styles.middle} pointerEvents="box-none">
        {activeNav === 'MAP' && <View style={styles.modeRow} pointerEvents="box-none"><PixelChip small accent={selected.accent} label="FIELD" on={mode === 'field'} onPress={() => setMode('field')} /><PixelChip small accent={selected.accent} label="ADVENTURE" on={mode === 'adventure'} onPress={() => setMode('adventure')} /></View>}
        {activeNav === 'MAP' && mode === 'adventure' && <AdventureScreen accent={selected.accent} avatarId={avatarId} />}
        {activeNav === 'DEX' && <DexScreen accent={selected.accent} />}
        {activeNav === 'SCAN' && <ScanScreen accent={selected.accent} />}
        {activeNav === 'QUESTS' && <QuestsScreen accent={selected.accent} onShowMap={() => setActiveNav('MAP')} />}
        {activeNav === 'RANKS' && <RanksScreen accent={selected.accent} />}
        {activeNav === 'PROFILE' && <ProfileScreen accent={selected.accent} avatarId={avatarId} onPickAvatar={setAvatarId} />}
      </View>
      <View>
        {activeNav === 'MAP' && mode === 'field' && <PixelBox style={styles.gap} padding={5} t={2}>
          <View style={styles.readout}>
            <Text numberOfLines={1} style={styles.eyebrow}>{selected.name.toUpperCase()}</Text>
            <View style={{ flex: 1 }}><PixelBar value={0.62} color={selected.accent} segments={14} /></View>
            <Text style={[styles.amount, { color: selected.accent }]}>62%</Text>
          </View>
        </PixelBox>}
        <PixelBox padding={4} style={styles.navBox} fill={px.cream}>
          <View style={styles.nav}>{navItems.map((item) => {
            const on = item.label === activeNav;
            const scan = item.label === 'SCAN';
            return <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} onPress={() => setActiveNav(item.label)} style={styles.navSlot}>
              {on || scan ? <PixelBox t={2} depth={0} padding={4} fill={on ? selected.accent : px.gold} style={styles.navActive}><View style={styles.navItem}><PixelIcon name={item.icon} size={22} color={on ? '#FFFFFF' : px.ink} /><Text style={[styles.navText, { color: on ? '#FFFFFF' : px.ink }]}>{item.label}</Text></View></PixelBox>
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
  gap: { marginBottom: 6 }, toastSlot: { position: 'absolute', left: 14, right: 14, bottom: 96, zIndex: 5 }, toastWrap: {}, toastText: { fontFamily: pixelFont, fontSize: 11, letterSpacing: 0.3 }, middle: { flex: 1 }, modeRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 4, paddingTop: 6 }, dexBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#1F3A2B' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, paddingTop: 8 },
  profileBox: { flex: 1 }, profile: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  portrait: { width: 40, height: 40, overflow: 'hidden' }, portraitSheet: { position: 'absolute', width: 160, height: 80, left: 0, top: 0 },
  name: { fontFamily: pixelFont, fontSize: 17, color: px.ink, lineHeight: 18 }, level: { fontFamily: pixelFontRegular, fontSize: 10, letterSpacing: 0.6, color: px.inkSoft },
  trophy: { width: 40, alignItems: 'center' }, trophyText: { fontFamily: pixelFont, fontSize: 13, color: px.ink, marginTop: 2 },
  eyebrow: { fontFamily: pixelFont, fontSize: 10, letterSpacing: 1, color: px.inkSoft },
  readout: { flexDirection: 'row', alignItems: 'center', gap: 8 }, amount: { fontFamily: pixelFont, fontSize: 16 },
  navBox: {}, nav: { flexDirection: 'row' }, navSlot: { flex: 1 }, navActive: { alignSelf: 'stretch' },
  navItem: { alignItems: 'center', gap: 3, paddingVertical: 4, paddingHorizontal: 2 }, navText: { fontFamily: pixelFont, fontSize: 9, letterSpacing: 0.4, color: px.inkSoft },
});
