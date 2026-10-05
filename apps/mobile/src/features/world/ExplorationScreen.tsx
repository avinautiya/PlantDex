import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { PixelBar } from '../../components/PixelBar';
import { PixelBox } from '../../components/PixelBox';
import { PixelIcon, type IconName } from '../../components/PixelIcon';
import { crispImage, pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { latLngToCell } from 'h3-js';
import { AdventureScreen } from '../rpg/AdventureScreen';
import { DexScreen } from '../dex/DexScreen';
import { PlantSprite } from '../dex/PlantSprite';
import { fieldLevel, lookForNow, walkStep } from '../game/progress';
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

/** The field's job in one card: today's goal, what to look for right now, and how far you walked. */
function FieldCard({ accent, onQuests, onDex }: { accent: string; onQuests: () => void; onDex: () => void }) {
  const { quests, entries, now, walkedToday, streak, liveLocation } = useGame();
  const open = quests.filter((q) => !q.claimed);
  const q = open.find((x) => x.done) ?? open.find((x) => x.scope === 'daily') ?? open[0];
  const look = lookForNow(new Date(now).getMonth() + 1, new Set(Object.keys(entries)));
  return <PixelBox style={styles.gap} padding={7} t={2}>
    {q && <Pressable accessibilityRole="button" accessibilityLabel={`Quest ${q.title}`} onPress={onQuests}>
      <View style={styles.cardRow}>
        <Text style={styles.eyebrow}>{q.done ? 'READY TO CLAIM' : q.scope === 'daily' ? 'TODAY' : q.scope === 'weekly' ? 'THIS WEEK' : 'EVENT'}</Text>
        <Text style={[styles.cardCount, { color: accent }]}>{Math.min(q.value, q.goal)}/{q.goal}</Text>
      </View>
      <Text style={styles.cardTitle} numberOfLines={1}>{q.title}</Text>
      <View style={{ marginTop: 4 }}><PixelBar value={q.goal ? Math.min(1, q.value / q.goal) : 0} color={q.done ? px.gold : accent} segments={16} /></View>
    </Pressable>}
    {look.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel="Plants to look for now" onPress={onDex} style={{ marginTop: 8 }}>
      <Text style={styles.eyebrow}>IN SEASON NEAR YOU · NOT FOUND YET</Text>
      <View style={styles.lookRow}>{look.map((sp) => <View key={sp.id} style={styles.lookItem}><PlantSprite species={sp} size={34} /><Text style={styles.lookName} numberOfLines={2}>{sp.common}</Text></View>)}</View>
    </Pressable>}
    <View style={[styles.cardRow, { marginTop: 6 }]}>
      <Text style={styles.stat}>{liveLocation ? `WALKED ${(walkedToday / 1000).toFixed(2)} KM · +5 PER 0.5` : 'WALKING COUNTS WITH GPS'}</Text>
      <Text style={styles.stat}>STREAK {streak} {streak === 1 ? 'DAY' : 'DAYS'}</Text>
    </View>
  </PixelBox>;
}

function Screen({ motion }: { motion: ReturnType<typeof usePlayerMotion> }) {
  const [avatarId, setAvatarId] = useState<AvatarId>('fox');
  const [activeNav, setActiveNav] = useState('MAP');
  const [mode, setMode] = useState<'field' | 'adventure'>('field');
  const { leaderboard, lifetimeXp, addWalk } = useGame();
  const lv = fieldLevel(lifetimeXp);
  // count real walking: speed-filtered steps, flushed every ~25 m so the store is not hammered every frame
  const walkRef = useRef<{ at: [number, number]; t: number; pending: number } | null>(null);
  useEffect(() => {
    const now = Date.now(), w = walkRef.current;
    if (!w) { walkRef.current = { at: motion.coordinate, t: now, pending: 0 }; return; }
    if (now - w.t < 1000) return;
    const d = walkStep(w.at, motion.coordinate, now - w.t);
    const pending = w.pending + d;
    walkRef.current = { at: motion.coordinate, t: now, pending: pending >= 25 ? 0 : pending };
    if (pending >= 25) addWalk(pending);
  }, [motion.coordinate, addWalk]);
  const rank = leaderboard.findIndex((r) => r.isMe) + 1;
  const selected = AVATARS.find((a) => a.id === avatarId) ?? AVATARS[0];
  return <View style={styles.screen}>
    <MapWorld motion={motion} />
    <PlayerAvatar motion={motion} avatarId={avatarId} />
    {(activeNav !== 'MAP' || mode === 'adventure') && <View style={styles.dexBackdrop} />}
    <SafeAreaView pointerEvents="box-none" style={styles.safeOuter}>
    <View pointerEvents="box-none" style={styles.safe}>
      <View style={styles.topBar}>
        <PixelBox padding={6} style={styles.profileBox}>
          <View style={styles.profile}>
            <PixelBox t={2} depth={0} padding={0} fill={selected.accent + '33'}><View style={styles.portrait}><Image source={selected.source} resizeMethod="scale" style={[styles.portraitSheet, crispImage]} /></View></PixelBox>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>Rowan</Text>
              <Text style={styles.level}>LV {String(lv.level).padStart(2, '0')} · {lv.title} · {lv.into}/{lv.need} XP</Text>
              <View style={{ marginTop: 4 }}><PixelBar value={lv.progress} color={selected.accent} segments={12} /></View>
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
        {activeNav === 'MAP' && <View style={styles.modeRow} pointerEvents="box-none">
          {([['field', 'REAL WORLD', 'map'], ['adventure', 'ADVENTURE', 'quests']] as const).map(([m, label, icon]) => {
            const on = mode === m;
            return <Pressable key={m} style={{ flex: 1 }} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={() => setMode(m)}>
              <PixelBox t={2} depth={on ? 0 : 1} padding={7} fill={on ? selected.accent : px.cream}>
                <View style={styles.modeBtn}><PixelIcon name={icon} size={20} color={on ? '#FFFFFF' : px.ink} /><Text style={[styles.modeText, on && { color: '#FFFFFF' }]}>{label}</Text></View>
              </PixelBox>
            </Pressable>;
          })}
        </View>}
        {activeNav === 'MAP' && mode === 'adventure' && <AdventureScreen accent={selected.accent} avatarId={avatarId} />}
        {activeNav === 'DEX' && <DexScreen accent={selected.accent} />}
        {activeNav === 'SCAN' && <ScanScreen accent={selected.accent} />}
        {activeNav === 'QUESTS' && <QuestsScreen accent={selected.accent} onShowMap={() => setActiveNav('MAP')} />}
        {activeNav === 'RANKS' && <RanksScreen accent={selected.accent} />}
        {activeNav === 'PROFILE' && <ProfileScreen accent={selected.accent} avatarId={avatarId} onPickAvatar={setAvatarId} />}
      </View>
      <View>
        {activeNav === 'MAP' && mode === 'field' && <FieldCard accent={selected.accent} onQuests={() => setActiveNav('QUESTS')} onDex={() => setActiveNav('DEX')} />}
        <PixelBox padding={4} style={styles.navBox} fill={px.cream}>
          <View style={styles.nav}>{navItems.map((item) => {
            const on = item.label === activeNav;
            const scan = item.label === 'SCAN';
            return <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} onPress={() => setActiveNav(item.label)} style={styles.navSlot}>
              {on || scan ? <PixelBox t={2} depth={0} padding={4} fill={on ? selected.accent : px.gold} style={styles.navActive}><View style={styles.navItem}><PixelIcon name={item.icon} size={26} color={on ? '#FFFFFF' : px.ink} /><Text style={[styles.navText, { color: on ? '#FFFFFF' : px.ink }]}>{item.label}</Text></View></PixelBox>
                : <View style={styles.navItem}><PixelIcon name={item.icon} size={26} color={px.inkSoft} /><Text style={styles.navText}>{item.label}</Text></View>}
            </Pressable>;
          })}</View>
        </PixelBox>
      </View>
    </View>
    </SafeAreaView>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 430, alignSelf: 'center', overflow: 'hidden', backgroundColor: '#9ED66B' },
  // SafeAreaView owns its padding (device insets) and drops ours, so the side gutter lives on an inner view
  safeOuter: { flex: 1 }, safe: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 12 },
  gap: { marginBottom: 6 }, toastSlot: { position: 'absolute', left: 14, right: 14, bottom: 96, zIndex: 5 }, toastWrap: {}, toastText: { fontFamily: pixelFont, fontSize: 14, letterSpacing: 0.3 }, middle: { flex: 1 }, modeRow: { flexDirection: 'row', gap: 6, paddingTop: 8 }, modeBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, modeText: { fontFamily: pixelFont, fontSize: 16, letterSpacing: 0.4, color: px.ink }, dexBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#1F3A2B' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, paddingTop: 8 },
  profileBox: { flex: 1 }, profile: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  portrait: { width: 40, height: 40, overflow: 'hidden' }, portraitSheet: { position: 'absolute', width: 160, height: 80, left: 0, top: 0 },
  name: { fontFamily: pixelFont, fontSize: 17, color: px.ink, lineHeight: 20 }, level: { fontFamily: pixelFontRegular, fontSize: 14, letterSpacing: 0.6, color: px.inkSoft },
  trophy: { width: 40, alignItems: 'center' }, trophyText: { fontFamily: pixelFont, fontSize: 13, color: px.ink, marginTop: 2 },
  eyebrow: { fontFamily: pixelFont, fontSize: 14, letterSpacing: 1, color: px.inkSoft },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, cardTitle: { fontFamily: pixelFont, fontSize: 15, color: px.ink, marginTop: 2 }, cardCount: { fontFamily: pixelFont, fontSize: 14 },
  lookRow: { flexDirection: 'row', gap: 6, marginTop: 3 }, lookItem: { flex: 1, alignItems: 'center', backgroundColor: '#FFF8E6', borderWidth: 2, borderColor: px.ink, paddingVertical: 2 }, lookName: { fontFamily: pixelFont, fontSize: 14, color: px.ink, marginTop: 1, paddingHorizontal: 2 },
  stat: { fontFamily: pixelFont, fontSize: 13, letterSpacing: 0.4, color: px.inkSoft },
  navBox: {}, nav: { flexDirection: 'row' }, navSlot: { flex: 1 }, navActive: { alignSelf: 'stretch' },
  navItem: { alignItems: 'center', gap: 4, paddingVertical: 6, paddingHorizontal: 2 }, navText: { fontFamily: pixelFont, fontSize: 13, letterSpacing: 0.4, color: px.inkSoft },
});
