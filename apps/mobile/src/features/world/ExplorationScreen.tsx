import { useState } from 'react';
import { Image, Platform, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { MapWorld } from './MapWorld';
import { AVATARS, type AvatarId, PlayerAvatar } from './PlayerAvatar';
import { usePlayerMotion } from './usePlayerMotion';

const navItems = ['MAP', 'DEX', 'SKINS', 'QUESTS', 'PROFILE'] as const;
const sans = Platform.OS === 'web' ? 'system-ui' : Platform.select({ ios: 'Avenir Next', android: 'sans-serif', default: 'system' });

function Mark({ active }: { active: boolean }) { return <View style={[styles.mark, active && styles.markActive]}><View style={[styles.markCore, active && styles.markCoreActive]} /></View>; }

export function ExplorationScreen() {
  const motion = usePlayerMotion();
  const [avatarId, setAvatarId] = useState<AvatarId>('fox');
  const [activeNav, setActiveNav] = useState<(typeof navItems)[number]>('MAP');
  const selectedAvatar = AVATARS.find((avatar) => avatar.id === avatarId) ?? AVATARS[0];
  return <View style={styles.screen}>
    <MapWorld motion={motion} />
    <PlayerAvatar motion={motion} avatarId={avatarId} />
    <SafeAreaView pointerEvents="box-none" style={styles.safe}>
      <View style={styles.topBar}>
        <View style={styles.profile}><View style={styles.profileMark}><View style={styles.profileLeafOne} /><View style={styles.profileLeafTwo} /></View><View><Text style={styles.name}>Rowan</Text><Text style={styles.level}>Trailblazer · Level 07</Text></View></View>
        <Pressable style={styles.weather}><View style={styles.sun}><View style={styles.sunCore} /></View><Text style={styles.weatherText}>72°</Text></Pressable>
      </View>
        <View>
        {activeNav === 'SKINS' && <View style={styles.roster}><View style={styles.rosterHeading}><View><Text style={styles.cardEyebrow}>LAUNCH ROSTER</Text><Text style={styles.rosterTitle}>Choose your trail guide</Text></View><Text style={styles.rosterCount}>6</Text></View><View style={styles.rosterGrid}>{AVATARS.map((avatar) => <Pressable accessibilityRole="button" accessibilityLabel={`Choose ${avatar.name}`} key={avatar.id} onPress={() => setAvatarId(avatar.id)} style={[styles.avatarChoice, avatar.id === avatarId && { borderColor: avatar.accent, backgroundColor: `${avatar.accent}1C` }]}><View style={styles.spriteFrame}><Image source={avatar.source} style={styles.spriteSheet} /></View><Text numberOfLines={1} style={[styles.avatarName, avatar.id === avatarId && { color: avatar.accent }]}>{avatar.name}</Text></Pressable>)}</View></View>}
        <View style={styles.progressCard}><View style={styles.progressTop}><View><Text style={styles.cardEyebrow}>{selectedAvatar.name.toUpperCase()}</Text><Text style={styles.cardTitle}>Mossy Trail</Text></View><Text style={[styles.cardAmount, { color: selectedAvatar.accent }]}>62%</Text></View><View style={styles.track}><View style={[styles.fill, { backgroundColor: selectedAvatar.accent }]} /></View><Text style={styles.cardCaption}>38 discoveries until your next skin</Text></View>
        <View style={styles.nav}>{navItems.map((item) => <Pressable key={item} onPress={() => setActiveNav(item)} style={[styles.navItem, item === activeNav && styles.activeNav]}><Mark active={item === activeNav} /><Text style={[styles.navText, item === activeNav && styles.activeText]}>{item}</Text></Pressable>)}</View>
      </View>
    </SafeAreaView>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 430, alignSelf: 'center', overflow: 'hidden', backgroundColor: '#EAF2DF' }, safe: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 14 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8 }, profile: { flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: 'rgba(255,255,252,0.94)', borderRadius: 24, paddingRight: 15, paddingVertical: 7, shadowColor: '#3D695B', shadowOpacity: 0.13, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }, profileMark: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E8F3D9' }, profileLeafOne: { position: 'absolute', width: 12, height: 22, borderRadius: 12, backgroundColor: '#5DA77D', transform: [{ rotate: '34deg' }, { translateX: -4 }] }, profileLeafTwo: { position: 'absolute', width: 10, height: 18, borderRadius: 10, backgroundColor: '#9FCB79', transform: [{ rotate: '-34deg' }, { translateX: 4 }] }, name: { fontFamily: sans, fontSize: 15, color: '#294B43', fontWeight: '700' }, level: { fontFamily: sans, fontSize: 10, color: '#6D917D', fontWeight: '500', marginTop: 1 }, weather: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,252,0.94)', shadowColor: '#3D695B', shadowOpacity: 0.13, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }, sun: { width: 18, height: 18, borderRadius: 9, borderWidth: 3, borderColor: '#EDB34A', alignItems: 'center', justifyContent: 'center' }, sunCore: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#EDB34A' }, weatherText: { fontFamily: sans, fontSize: 10, fontWeight: '700', color: '#4D7768', marginTop: 2 },
  progressCard: { backgroundColor: 'rgba(255,255,252,0.96)', padding: 15, borderRadius: 18, marginBottom: 11, shadowColor: '#3D695B', shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } }, progressTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }, cardEyebrow: { fontFamily: sans, fontSize: 10, letterSpacing: 0.5, color: '#729B76', fontWeight: '700' }, cardTitle: { fontFamily: sans, fontSize: 17, color: '#294B43', fontWeight: '700', marginTop: 3 }, cardAmount: { fontFamily: sans, fontSize: 17, color: '#D9843C', fontWeight: '700' }, track: { height: 6, backgroundColor: '#E7EFE1', borderRadius: 6, marginTop: 11, overflow: 'hidden' }, fill: { width: '62%', height: '100%', borderRadius: 6, backgroundColor: '#6BB58A' }, cardCaption: { fontFamily: sans, fontSize: 11, color: '#789285', marginTop: 7 },
  nav: { height: 70, backgroundColor: 'rgba(255,255,252,0.98)', borderRadius: 20, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-around', shadowColor: '#3D695B', shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } }, navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 }, activeNav: { backgroundColor: '#E1F1DF', borderRadius: 15, margin: 6 }, mark: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: '#A2BCAF', alignItems: 'center', justifyContent: 'center' }, markActive: { borderColor: '#4A9E75' }, markCore: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#A2BCAF' }, markCoreActive: { backgroundColor: '#4A9E75' }, navText: { fontFamily: sans, fontSize: 9, color: '#789285', fontWeight: '600' }, activeText: { color: '#3B805F', fontWeight: '700' },
  roster: { marginBottom: 10, padding: 13, borderRadius: 18, backgroundColor: 'rgba(255,255,252,0.96)', shadowColor: '#3D695B', shadowOpacity: 0.14, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } }, rosterHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 }, rosterTitle: { fontFamily: sans, fontSize: 16, color: '#294B43', fontWeight: '700', marginTop: 2 }, rosterCount: { width: 27, height: 27, borderRadius: 14, textAlign: 'center', textAlignVertical: 'center', overflow: 'hidden', backgroundColor: '#E1F1DF', color: '#4A9E75', fontWeight: '800', fontSize: 12 }, rosterGrid: { flexDirection: 'row', justifyContent: 'space-between', gap: 5 }, avatarChoice: { width: 48, alignItems: 'center', paddingVertical: 4, borderRadius: 11, borderWidth: 1, borderColor: 'transparent' }, spriteFrame: { width: 36, height: 36, overflow: 'hidden', borderRadius: 8, backgroundColor: '#EDF5E8' }, spriteSheet: { width: 144, height: 72 }, avatarName: { fontFamily: sans, fontSize: 7, marginTop: 3, color: '#577568', fontWeight: '700' },
});
