import { useEffect, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PixelBar } from '../../components/PixelBar';
import { PixelBox } from '../../components/PixelBox';
import { PixelIcon, type IconName } from '../../components/PixelIcon';
import { crispImage, pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { latLngToCell } from 'h3-js';
import { AdventureScreen } from '../rpg/AdventureScreen';
import { DexScreen } from '../dex/DexScreen';
import { PlantSprite } from '../dex/PlantSprite';
import { HelpButton, HelpMap, type Destination } from '../help/HelpMap';
import { loadText, saveText } from '../../lib/storage';
import { checklist } from '../rpg/objective';
import { speciesOf } from '../rpg/stats';
import { fieldLevel, lookForNow, walkStep } from '../game/progress';
import { NearbyProvider, useNearby, type Spot } from '../field/NearbyProvider';
import { fmtDistance } from '../field/nearby';
import { WIND_SEEDERS, compass, isWindy, windStrength } from '../field/wind';
import { WindLayer } from '../../components/WindLayer';
import { SPECIES } from '../dex/species';
import Svg, { Polygon } from 'react-native-svg';
import { GameProvider, useGame } from '../game/GameProvider';
import { AVATAR_SHIFT, H3_RES } from '../map/hexGrid';
import { ProfileScreen } from '../profile/ProfileScreen';
import { RanksScreen } from '../profile/RanksScreen';
import { ScanScreen } from '../scan/ScanScreen';
import { QuestsScreen } from '../quests/QuestsScreen';
import { MapWorld } from './MapWorld';
import { AVATARS, type AvatarId, PlayerAvatar } from './PlayerAvatar';
import { usePlayerMotion } from './usePlayerMotion';

type GameMode = 'field' | 'adventure';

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
  const [avatarId, setAvatarId] = useState<AvatarId>('fox');
  // The installed app opens into the bundled, offline story. Real-world exploration
  // starts only when the player explicitly chooses FIELD during this session.
  const [mode, setMode] = useState<GameMode>(Platform.OS === 'web' ? 'field' : 'adventure');
  const [preferencesReady, setPreferencesReady] = useState(false);
  useEffect(() => {
    let active = true;
    void loadText('plantdex.preferences.v1').then((text) => {
      if (!active) return;
      try {
        const saved = text ? JSON.parse(text) as { avatar?: string; mode?: string } : null;
        const avatar = AVATARS.find((a) => a.id === saved?.avatar);
        if (avatar) setAvatarId(avatar.id);
        if (Platform.OS === 'web' && (saved?.mode === 'adventure' || saved?.mode === 'field')) setMode(saved.mode);
      } catch { /* Keep defaults if a local preference file is damaged. */ }
      setPreferencesReady(true);
    });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (preferencesReady) void saveText('plantdex.preferences.v1', JSON.stringify({ avatar: avatarId, mode }));
  }, [avatarId, mode, preferencesReady]);
  const motion = usePlayerMotion(Platform.OS === 'web' || (preferencesReady && mode === 'field'));
  const originId = latLngToCell(motion.coordinate[1], motion.coordinate[0], H3_RES);
  return <GameProvider originId={originId} liveLocation={motion.isLive}><NearbyProvider coordinate={motion.coordinate} live={motion.isLive}><Screen motion={motion} mode={mode} setMode={setMode} avatarId={avatarId} setAvatarId={setAvatarId} /></NearbyProvider></GameProvider>;
}

/** Compass arrow: `deg` is a bearing (0 = north). Rotated on a View because SVG transforms are unreliable on web. */
const Arrow = ({ deg, color }: { deg: number; color: string }) => <View style={{ width: 16, height: 16, transform: [{ rotate: `${deg - 90}deg` }] }}><Svg width={16} height={16} viewBox="-8 -8 16 16"><Polygon points="7,0 -6,-6 -6,6" fill={color} /></Svg></View>;
const DEX_BY_ID = new Map(SPECIES.map((x) => [x.id, x]));
const titleCase = (t: string) => t.replace(/\b\w/g, (c) => c.toUpperCase());

/** A real place where people have recorded plants: what grows there, and a way to get there. */
function HotspotPanel({ spot, accent, onClose }: { spot: Spot; accent: string; onClose: () => void }) {
  const { guide, guided } = useNearby();
  const { entries } = useGame();
  const on = guided?.id === spot.id;
  return <PixelBox style={styles.gap} padding={8} t={2}>
    <View style={styles.cardRow}>
      <Text style={styles.eyebrow}>PLANT HOTSPOT</Text>
      <View style={styles.dirRow}><Arrow deg={spot.deg} color={accent} /><Text style={[styles.cardCount, { color: accent }]}>{fmtDistance(spot.m)} {spot.dir}</Text></View>
    </View>
    <Text style={styles.cardTitle}>{spot.species.length} kinds · {spot.count} sightings</Text>
    <View style={styles.spList}>{spot.species.slice(0, 6).map((x) => {
      const dex = x.dexId ? DEX_BY_ID.get(x.dexId) : undefined;
      return <View key={x.sci} style={styles.spItem}>
        {dex ? <PlantSprite species={dex} size={30} /> : x.photo ? <Image source={{ uri: x.photo }} style={styles.thumb} accessibilityLabel={x.common} /> : <View style={styles.thumb} />}
        <View style={{ flex: 1 }}>
          <Text style={styles.spName} numberOfLines={1}>{dex ? dex.common : titleCase(x.common)}</Text>
          <Text style={styles.spMeta} numberOfLines={1}>{dex ? (entries[dex.id] ? 'IN YOUR DEX' : 'NEW FOR YOUR DEX') : 'SEEN HERE'} · {x.n}x</Text>
        </View>
      </View>;
    })}</View>
    <View style={[styles.cardRow, { gap: 6, marginTop: 8 }]}>
      <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={on ? 'Stop guiding' : 'Guide me'} onPress={() => guide(on ? null : spot.id)}>
        <PixelBox t={2} depth={1} padding={9} fill={on ? px.creamDeep : accent}><Text style={[styles.btnText, on && { color: px.ink }]}>{on ? 'STOP GUIDING' : 'GUIDE ME'}</Text></PixelBox>
      </Pressable>
      <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel="Close" onPress={onClose}>
        <PixelBox t={2} depth={1} padding={9} fill={px.creamDeep}><Text style={[styles.btnText, { color: px.ink }]}>CLOSE</Text></PixelBox>
      </Pressable>
    </View>
    <Text style={styles.credit}>Verified sightings from the iNaturalist community. Your location is rounded to a few kilometres.</Text>
  </PixelBox>;
}

/** The field's job in one card: today's goal, what to look for right now, and how far you walked. */
function FieldCard({ accent, onQuests, onDex, onRewards }: { accent: string; onQuests: () => void; onDex: () => void; onRewards: () => void }) {
  const { quests, entries, now, walkedToday, streak, liveLocation, chest, levelRewards } = useGame();
  const unclaimed = levelRewards.filter((r) => !r.claimed).length;
  const open = quests.filter((q) => !q.claimed);
  const q = open.find((x) => x.done) ?? open.find((x) => x.scope === 'daily') ?? open[0];
  const look = lookForNow(new Date(now).getMonth() + 1, new Set(Object.keys(entries)));
  const { spots, guided, status, wind, select } = useNearby();
  const target = guided ?? spots[0];
  const windy = isWindy(wind);
  return <PixelBox style={styles.gap} padding={7} t={2}>
    {(chest.ready || unclaimed > 0) && <Pressable accessibilityRole="button" accessibilityLabel="Open rewards" onPress={onRewards} style={styles.chestBar}>
      <Text style={styles.chestText}>{chest.ready ? `DAY ${chest.day} CHEST READY` : `${unclaimed} LEVEL REWARD${unclaimed > 1 ? 'S' : ''} WAITING`}</Text>
      <Text style={styles.chestText}>OPEN</Text>
    </Pressable>}
    {q && <Pressable accessibilityRole="button" accessibilityLabel={`Quest ${q.title}`} onPress={onQuests}>
      <View style={styles.cardRow}>
        <Text style={styles.eyebrow}>{q.done ? 'READY TO CLAIM' : q.scope === 'daily' ? 'TODAY' : q.scope === 'weekly' ? 'THIS WEEK' : 'EVENT'}</Text>
        <Text style={[styles.cardCount, { color: accent }]}>{Math.min(q.value, q.goal)}/{q.goal}</Text>
      </View>
      <Text style={styles.cardTitle} numberOfLines={1}>{q.title}</Text>
      <View style={{ marginTop: 4 }}><PixelBar value={q.goal ? Math.min(1, q.value / q.goal) : 0} color={q.done ? px.gold : accent} segments={16} /></View>
    </Pressable>}
    <Pressable accessibilityRole="button" accessibilityLabel="Nearest plant hotspot" onPress={() => target && select(target.id)} style={[styles.hotRow, guided && { backgroundColor: '#FFF1C9' }]}>
      {target ? <>
        <Arrow deg={target.deg} color={guided ? '#C98A1B' : '#2F8A4A'} />
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>{guided ? 'GUIDING TO HOTSPOT' : 'NEAREST PLANT HOTSPOT'}</Text>
          <Text style={styles.hotText} numberOfLines={1}>{fmtDistance(target.m)} {target.dir} · {target.species.length} kinds of plant</Text>
        </View>
        <Text style={[styles.cardCount, { color: accent }]}>VIEW</Text>
      </> : <Text style={styles.hotText}>{status === 'loading' ? 'Finding real plant hotspots near you...' : status === 'offline' ? 'Plant hotspots need internet.' : 'No hotspots recorded nearby yet.'}</Text>}
    </Pressable>
    {look.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel="Plants to look for now" onPress={onDex} style={{ marginTop: 8 }}>
      <Text style={styles.eyebrow}>{windy ? `WINDY: SEEDS ARE FLYING. TRY ${WIND_SEEDERS.slice(0, 2).map((id) => DEX_BY_ID.get(id)?.common.toUpperCase()).join(', ')}` : 'IN SEASON NEAR YOU · NOT FOUND YET'}</Text>
      <View style={styles.lookRow}>{look.map((sp) => <View key={sp.id} style={styles.lookItem}><PlantSprite species={sp} size={34} /><Text style={styles.lookName} numberOfLines={2}>{sp.common}</Text></View>)}</View>
    </Pressable>}
    <View style={[styles.cardRow, { marginTop: 6 }]}>
      <Text style={styles.stat}>{liveLocation ? `WALKED ${(walkedToday / 1000).toFixed(2)} KM` : 'WALK: GPS ONLY'}</Text>
      <Text style={styles.stat}>WIND {Math.round(wind.kmh)} KM/H {compass(wind.fromDeg)} · {streak}D</Text>
    </View>
  </PixelBox>;
}

function Screen({ motion, mode, setMode, avatarId, setAvatarId }: {
  motion: ReturnType<typeof usePlayerMotion>;
  mode: GameMode;
  setMode: (mode: GameMode | ((current: GameMode) => GameMode)) => void;
  avatarId: AvatarId;
  setAvatarId: (avatar: AvatarId) => void;
}) {
  const [activeNav, setActiveNav] = useState('MAP');
  const { leaderboard, lifetimeXp, addWalk } = useGame();
  const { wind, selected: spot, select: selectSpot } = useNearby();
  // Web keeps its first-visit guide. The installed game opens directly into play;
  // the guide is still available from the ? button at any time.
  const [help, setHelp] = useState<null | 'first' | 'open'>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let active = true;
    void loadText('plantdex.help.v1').then((t) => { if (active && !t) setHelp('first'); });
    return () => { active = false; };
  }, []);
  const closeHelp = () => { setHelp(null); void saveText('plantdex.help.v1', '1'); };
  const goHelp = (d: Destination) => { setActiveNav(d.nav); if (d.mode) setMode(d.mode); closeHelp(); };
  const lv = fieldLevel(lifetimeXp);
  // desktop shortcuts: 1-5 switch tabs, T switches mode (Adventure keeps arrows/WASD, Enter/E and M/Esc for itself)
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const tabs = ['MAP', 'DEX', 'SCAN', 'QUESTS', 'PROFILE'];
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'))) return;
      if (e.key >= '1' && e.key <= '5') { setActiveNav(tabs[Number(e.key) - 1]); }
      else if (e.key === 't' || e.key === 'T') { setActiveNav('MAP'); setMode((m) => (m === 'field' ? 'adventure' : 'field')); }
      else if (e.key === 'Escape') setActiveNav((n) => (n === 'MAP' ? n : 'MAP'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setMode]);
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
  const { width: ww, height: wh } = useWindowDimensions();
  const wide = Platform.OS === 'web' && ww >= 1000 && wh >= 480;
  const touch = Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
  const sideW = ww >= 1300 ? 470 : 420;
  const zoom = wh >= 760 ? 2 : 1.5;
  const accent = selected.accent;
  const fieldMode = activeNav === 'MAP' && mode === 'field';

  const topBar = <View style={styles.topBar}>
    <PixelBox padding={6} style={styles.profileBox}>
      <View style={styles.profile}>
        <PixelBox t={2} depth={0} padding={0} fill={accent + '33'}><View style={styles.portrait}><Image source={selected.source} resizeMethod="scale" style={[styles.portraitSheet, crispImage]} /></View></PixelBox>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>Rowan</Text>
          <Text style={styles.level}>LV {String(lv.level).padStart(2, '0')} · {lv.title} · {lv.into}/{lv.need} XP</Text>
          <View style={{ marginTop: 4 }}><PixelBar value={lv.progress} color={accent} segments={12} /></View>
        </View>
      </View>
    </PixelBox>
    <Pressable accessibilityRole="button" accessibilityLabel={`Leaderboard, rank ${rank}`} onPress={() => setActiveNav('RANKS')}>
      <PixelBox padding={6} fill={activeNav === 'RANKS' ? accent : px.gold}>
        <View style={styles.trophy}><PixelIcon name="trophy" size={24} color={activeNav === 'RANKS' ? '#FFFFFF' : px.ink} /><Text style={[styles.trophyText, activeNav === 'RANKS' && { color: '#FFFFFF' }]}>#{rank}</Text></View>
      </PixelBox>
    </Pressable>
    <HelpButton onPress={() => setHelp('open')} />
  </View>;
  const helpOverlay = help ? <HelpMap first={help === 'first'} accent={accent} onGo={goHelp} onClose={closeHelp} /> : null;
  const modeRow = <View style={styles.modeRow} pointerEvents="box-none">
    {([['field', 'REAL WORLD', 'map'], ['adventure', 'ADVENTURE', 'quests']] as const).map(([m, label, icon]) => {
      const on = mode === m;
      return <Pressable key={m} style={{ flex: 1 }} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={() => setMode(m)}>
        <PixelBox t={2} depth={on ? 0 : 1} padding={7} fill={on ? accent : px.cream}>
          <View style={styles.modeBtn}><PixelIcon name={icon} size={20} color={on ? '#FFFFFF' : px.ink} /><Text style={[styles.modeText, on && { color: '#FFFFFF' }]}>{label}</Text></View>
        </PixelBox>
      </Pressable>;
    })}
  </View>;
  const tabContent = <>
    {activeNav === 'DEX' && <DexScreen accent={accent} />}
    {activeNav === 'SCAN' && <ScanScreen accent={accent} />}
    {activeNav === 'QUESTS' && <QuestsScreen accent={accent} onShowMap={() => setActiveNav('MAP')} />}
    {activeNav === 'RANKS' && <RanksScreen accent={accent} />}
    {activeNav === 'PROFILE' && <ProfileScreen accent={accent} avatarId={avatarId} onPickAvatar={setAvatarId} />}
  </>;
  const fieldPanel = spot ? <HotspotPanel spot={spot} accent={accent} onClose={() => selectSpot(null)} /> : <FieldCard accent={accent} onQuests={() => setActiveNav('QUESTS')} onDex={() => setActiveNav('DEX')} onRewards={() => setActiveNav('PROFILE')} />;
  const navBar = <PixelBox padding={4} style={styles.navBox} fill={px.cream}>
    <View style={styles.nav}>{navItems.map((item) => {
      const on = item.label === activeNav;
      const scan = item.label === 'SCAN';
      return <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} onPress={() => setActiveNav(item.label)} style={styles.navSlot}>
        {on || scan ? <PixelBox t={2} depth={0} padding={4} fill={on ? accent : px.gold} style={styles.navActive}><View style={styles.navItem}><PixelIcon name={item.icon} size={26} color={on ? '#FFFFFF' : px.ink} /><Text style={[styles.navText, { color: on ? '#FFFFFF' : px.ink }]}>{item.label}</Text></View></PixelBox>
          : <View style={styles.navItem}><PixelIcon name={item.icon} size={26} color={px.inkSoft} /><Text style={styles.navText}>{item.label}</Text></View>}
      </Pressable>;
    })}</View>
  </PixelBox>;

  // ---------------------------------------------------------------- desktop: panels on the left, a big stage on the right
  if (wide) {
    return <View style={styles.wideRoot}>
      <View style={[styles.side, { width: sideW }]}>
        {topBar}
        {activeNav === 'MAP' && modeRow}
        <View style={styles.sideMiddle}>
          {activeNav === 'MAP' ? <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 8 }}>{mode === 'field' ? fieldPanel : <AdventureSide accent={accent} />}</ScrollView> : <View style={{ flex: 1 }}>{tabContent}</View>}
        </View>
        <View style={styles.toastSlot} pointerEvents="box-none"><Toast /></View>
        {navBar}
        <Text style={styles.keys}>KEYS: 1-5 TABS · T MODE · ARROWS OR WASD WALK · ENTER ACT · ESC BACK</Text>
      </View>
      <View style={styles.stage}>
        {activeNav === 'MAP' && mode === 'adventure'
          ? <AdventureScreen accent={accent} avatarId={avatarId} scale={zoom} controls={touch} />
          : <>
            <MapWorld motion={motion} pad={{ top: 0, bottom: 0 }} compact />
            <WindLayer fromDeg={wind.fromDeg} strength={windStrength(wind.kmh)} />
            <PlayerAvatar motion={motion} avatarId={avatarId} />
          </>}
      </View>
      {helpOverlay}
    </View>;
  }

  // ---------------------------------------------------------------- phone and tablet: one column over the map
  if (activeNav === 'MAP' && mode === 'adventure') {
    return <SafeAreaView style={styles.storyScreen}>
      <View style={styles.storyBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Return to real world" onPress={() => setMode('field')} style={styles.storyBack}>
          <PixelIcon name="map" size={20} color={px.cream} /><Text style={styles.storyBackText}>FIELD</Text>
        </Pressable>
        <Text style={styles.storyTitle}>THE LAST SEED</Text>
        <HelpButton onPress={() => setHelp('open')} />
      </View>
      <AdventureScreen accent={accent} avatarId={avatarId} />
      {helpOverlay}
    </SafeAreaView>;
  }
  return <View style={styles.screen}>
    <MapWorld motion={motion} />
    {fieldMode && <WindLayer fromDeg={wind.fromDeg} strength={windStrength(wind.kmh)} />}
    <PlayerAvatar motion={motion} avatarId={avatarId} shiftY={fieldMode ? AVATAR_SHIFT : 0} />
    {(activeNav !== 'MAP' || mode === 'adventure') && <View style={styles.dexBackdrop} />}
    <SafeAreaView pointerEvents="box-none" style={styles.safeOuter}>
    <View pointerEvents="box-none" style={styles.safe}>
      {topBar}
      <View style={styles.toastSlot} pointerEvents="box-none"><Toast /></View>
      <View style={styles.middle} pointerEvents="box-none">
        {activeNav === 'MAP' && modeRow}
        {tabContent}
      </View>
      <View>
        {fieldMode && fieldPanel}
        {navBar}
      </View>
    </View>
    </SafeAreaView>
    {helpOverlay}
  </View>;
}

/** Desktop side panel for Adventure: the chapter checklist and the team, so the big stage stays clear. */
function AdventureSide({ accent }: { accent: string }) {
  const { rpg } = useGame();
  const list = checklist(rpg);
  const team = rpg.party.map((u) => rpg.roster.find((c) => c.uid === u)).filter((c): c is NonNullable<typeof c> => !!c);
  return <View style={{ gap: 8 }}>
    <PixelBox padding={10} t={2}>
      <Text style={styles.eyebrow}>{list ? list.title : 'GREENWOOD RESTORED'}</Text>
      {list ? list.steps.map((st, i) => <View key={i} style={styles.sideStep}>
        <View style={[styles.sideBox, st.done && { backgroundColor: accent }]} />
        <Text style={[styles.sideStepText, st.done && { color: px.inkSoft, textDecorationLine: 'line-through' }]}>{st.text}</Text>
      </View>) : <Text style={styles.sideStepText}>The Blight is gone. Keep exploring, search bushes and befriend every plant.</Text>}
    </PixelBox>
    <PixelBox padding={10} t={2}>
      <Text style={styles.eyebrow}>YOUR TEAM</Text>
      {team.map((c) => <View key={c.uid} style={styles.sideStep}><PlantSprite species={speciesOf(c.speciesId)} size={34} /><Text style={styles.sideStepText}>{speciesOf(c.speciesId).common} · LV {c.level}</Text></View>)}
      <Text style={styles.sideHint}>Walk with arrows or WASD. Enter or E to talk, search and open. M opens the menu.</Text>
    </PixelBox>
  </View>;
}

const styles = StyleSheet.create({
  storyScreen: { flex: 1, backgroundColor: '#1F3A2B' },
  storyBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 4, minHeight: 48 },
  storyBack: { flexDirection: 'row', gap: 6, alignItems: 'center', minHeight: 44, paddingRight: 12 },
  storyBackText: { fontFamily: pixelFont, fontSize: 14, color: px.cream },
  storyTitle: { fontFamily: pixelFont, fontSize: 18, color: px.cream },
  wideRoot: { flex: 1, flexDirection: 'row', backgroundColor: '#1F3A2B' },
  side: { backgroundColor: '#1F3A2B', paddingHorizontal: 12, paddingBottom: 8, borderRightWidth: 4, borderRightColor: '#0F1D15' },
  sideMiddle: { flex: 1, minHeight: 0 }, stage: { flex: 1, overflow: 'hidden', position: 'relative', backgroundColor: '#9ED66B' },
  keys: { fontFamily: pixelFontRegular, fontSize: 12, lineHeight: 16, color: '#9DB8A5', textAlign: 'center', marginTop: 8 },
  sideStep: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }, sideBox: { width: 18, height: 18, borderWidth: 2, borderColor: px.ink, backgroundColor: '#FFF8E6' },
  sideStepText: { flex: 1, fontFamily: pixelFontRegular, fontSize: 15, lineHeight: 19, color: px.ink }, sideHint: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 17, color: px.inkSoft, marginTop: 8 },
  screen: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', overflow: 'hidden', backgroundColor: '#9ED66B' },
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
  hotRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, padding: 5, borderWidth: 2, borderColor: px.ink, backgroundColor: '#E8F6D8' }, hotText: { fontFamily: pixelFont, fontSize: 14, color: px.ink },
  dirRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  spList: { marginTop: 6, gap: 4 }, spItem: { flexDirection: 'row', alignItems: 'center', gap: 8 }, thumb: { width: 30, height: 30, backgroundColor: '#DDD3B0', borderWidth: 2, borderColor: px.ink },
  spName: { fontFamily: pixelFont, fontSize: 14, color: px.ink }, spMeta: { fontFamily: pixelFontRegular, fontSize: 12, color: px.inkSoft },
  btnText: { fontFamily: pixelFont, fontSize: 15, color: '#FFFFFF', textAlign: 'center' }, credit: { fontFamily: pixelFontRegular, fontSize: 11, lineHeight: 14, color: px.inkSoft, marginTop: 6 },
  chestBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: px.gold, borderWidth: 2, borderColor: px.ink, paddingHorizontal: 8, paddingVertical: 6, marginBottom: 8 }, chestText: { fontFamily: pixelFont, fontSize: 14, color: px.ink },
  stat: { fontFamily: pixelFont, fontSize: 13, letterSpacing: 0.4, color: px.inkSoft },
  navBox: {}, nav: { flexDirection: 'row' }, navSlot: { flex: 1 }, navActive: { alignSelf: 'stretch' },
  navItem: { alignItems: 'center', gap: 4, paddingVertical: 6, paddingHorizontal: 2 }, navText: { fontFamily: pixelFont, fontSize: 13, letterSpacing: 0.4, color: px.inkSoft },
});
