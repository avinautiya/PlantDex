import { Link, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { PixelBox } from '../../components/PixelBox';
import { crispImage, pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { fetchVisitorCount } from '../../lib/analytics';
import { PlantSprite } from '../dex/PlantSprite';
import { SPECIES } from '../dex/species';
import { AVATARS } from '../world/PlayerAvatar';

const BY_ID = new Map(SPECIES.map((x) => [x.id, x]));
const SCENE = ['bluebonnet', 'firewheel', 'liveoak', 'bluestem', 'redbud', 'sunflower', 'pecan', 'paintbrush', 'cedarelm', 'blackeyed'];
const FRAMES = [0, 1, 2, 3, 7, 6, 5, 4];
const HERO_H = 520;

function Cloud({ w, top, size, delay, dur }: { w: number; top: number; size: number; delay: number; dur: number }) {
  const x = useSharedValue(0);
  useEffect(() => { x.value = withDelay(delay, withRepeat(withTiming(1, { duration: dur, easing: Easing.linear }), -1, false)); }, [x, delay, dur]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: -size * 3 + x.value * (w + size * 3) }] }));
  return <Animated.View pointerEvents="none" style={[s.abs, { top }, st]}>
    <View style={{ width: size * 3, height: size, backgroundColor: '#FFFFFF' }} />
    <View style={[s.abs, { left: size * 0.5, top: -size * 0.6, width: size * 1.6, height: size, backgroundColor: '#FFFFFF' }]} />
    <View style={[s.abs, { left: size * 1.5, top: -size * 0.35, width: size * 1.2, height: size * 0.8, backgroundColor: '#FFFFFF' }]} />
  </Animated.View>;
}

function Sway({ children, phase, amp = 3 }: { children: React.ReactNode; phase: number; amp?: number }) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = withDelay(phase * 900, withRepeat(withSequence(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }), withTiming(-1, { duration: 1500, easing: Easing.inOut(Easing.sin) })), -1, true)); }, [t, phase]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: 14 }, { rotate: `${t.value * amp}deg` }, { translateY: -14 }] }));
  return <Animated.View style={st}>{children}</Animated.View>;
}

function Walker({ w, y }: { w: number; y: number }) {
  const x = useSharedValue(0);
  const [f, setF] = useState(0);
  const [i, setI] = useState(0);
  useEffect(() => { x.value = withRepeat(withTiming(1, { duration: 16000, easing: Easing.linear }), -1, false); }, [x]);
  useEffect(() => { const t = setInterval(() => setF((n) => (n + 1) % FRAMES.length), 110); return () => clearInterval(t); }, []);
  useEffect(() => { const t = setInterval(() => setI((n) => (n + 1) % AVATARS.length), 16000); return () => clearInterval(t); }, []);
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: -80 + x.value * (w + 160) }] }));
  const a = AVATARS[i], fr = FRAMES[f];
  return <Animated.View pointerEvents="none" style={[s.abs, { top: y, width: 72, height: 72, overflow: 'hidden' }, st]}>
    <Image source={a.source} resizeMethod="scale" style={[crispImage, { position: 'absolute', width: 288, height: 144, left: -(fr % 4) * 72, top: -Math.floor(fr / 4) * 72 }]} />
  </Animated.View>;
}

function Butterfly({ w, i }: { w: number; i: number }) {
  const x = useSharedValue((i * 173) % Math.max(w - 12, 1)), y = useSharedValue(120 + ((i * 61) % 120)), flap = useSharedValue(0);
  useEffect(() => {
    const t = setInterval(() => {
      x.value = withTiming(Math.max(0, Math.min(w - 12, x.value + (Math.random() - 0.5) * 260)), { duration: 2200, easing: Easing.inOut(Easing.sin) });
      y.value = withTiming(Math.max(90, Math.min(280, y.value + (Math.random() - 0.5) * 90)), { duration: 2200, easing: Easing.inOut(Easing.sin) });
    }, 2300 + i * 150);
    const f = setInterval(() => { flap.value = flap.value ? 0 : 1; }, 170 + i * 20);
    return () => { clearInterval(t); clearInterval(f); };
  }, [w, i, x, y, flap]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
  const wing = useAnimatedStyle(() => ({ height: flap.value ? 4 : 9 }));
  return <Animated.View pointerEvents="none" style={[s.abs, st]}><Animated.View style={[{ width: 11, backgroundColor: ['#FF8FB1', '#FFE066', '#B79CFF', '#FFFFFF'][i % 4], borderWidth: 2, borderColor: '#14231B' }, wing]} /></Animated.View>;
}

/** The hero art: sky, drifting clouds, hills, a row of swaying native plants, an explorer walking past. */
function Scene({ w }: { w: number }) {
  const plants = useMemo(() => SCENE.map((id) => BY_ID.get(id)).filter((x): x is NonNullable<typeof x> => !!x), []);
  const per = Math.max(1, Math.floor(w / 110));
  return <View style={[s.scene, { width: w, height: HERO_H }]} pointerEvents="none">
    <View style={[s.abs, { left: 0, right: 0, top: 0, height: HERO_H, backgroundColor: '#9ED8F0' }]} />
    <View style={[s.abs, { left: 0, right: 0, top: 150, height: HERO_H, backgroundColor: '#B9E6F5' }]} />
    <View style={[s.abs, { left: 0, right: 0, top: 260, height: HERO_H, backgroundColor: '#D9F2F2' }]} />
    <Cloud w={w} top={40} size={26} delay={0} dur={70000} /><Cloud w={w} top={100} size={18} delay={20000} dur={95000} /><Cloud w={w} top={70} size={22} delay={42000} dur={80000} />
    <View style={[s.abs, { left: -40, bottom: 120, width: w * 0.55, height: 130, backgroundColor: '#7CC56A' }]} />
    <View style={[s.abs, { right: -60, bottom: 120, width: w * 0.6, height: 100, backgroundColor: '#6DB55D' }]} />
    <View style={[s.abs, { left: 0, right: 0, bottom: 0, height: 135, backgroundColor: '#8FCB62' }]} />
    <View style={[s.abs, { left: 0, right: 0, bottom: 0, height: 14, backgroundColor: '#5FA847' }]} />
    {Array.from({ length: Math.ceil(w / 26) }, (_, i) => <View key={i} style={[s.abs, { left: i * 26 + ((i * 7) % 9), bottom: 14 + ((i * 11) % 90), width: 4, height: 8, backgroundColor: i % 3 ? '#6FB354' : '#5FA847' }]} />)}
    <View style={[s.abs, { left: 0, right: 0, bottom: 0, height: 135, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end', paddingBottom: 18 }]}>
      {plants.slice(0, Math.max(per, 4)).map((sp, i) => <Sway key={sp.id} phase={i * 0.4} amp={sp.form === 'tree' ? 1.5 : 4}><PlantSprite species={sp} size={sp.form === 'tree' ? 108 : 78 + (i % 3) * 8} /></Sway>)}
    </View>
    <Walker w={w} y={HERO_H - 138} />
    {Array.from({ length: 5 }, (_, i) => <Butterfly key={i} w={w} i={i} />)}
  </View>;
}

function Title({ big }: { big: boolean }) {
  return <View>
    <Text style={[s.title, big && s.titleBig]}>PLANTDEX</Text>
    <Text style={[s.tag, big && { fontSize: 22, lineHeight: 28 }]}>Find real plants. Befriend them. Save Greenwood.</Text>
  </View>;
}

function PlayButton({ big, onPress }: { big: boolean; onPress: () => void }) {
  const glow = useSharedValue(0);
  useEffect(() => { glow.value = withRepeat(withSequence(withTiming(1, { duration: 900 }), withTiming(0, { duration: 900 })), -1, true); }, [glow]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: glow.value * -3 }] }));
  return <Animated.View style={st}>
    <Pressable accessibilityRole="button" accessibilityLabel="Play now" onPress={onPress}>
      <PixelBox t={3} depth={2} padding={big ? 16 : 13} fill={px.gold}><Text style={[s.playText, big && { fontSize: 30 }]}>PLAY NOW</Text></PixelBox>
    </Pressable>
  </Animated.View>;
}

const MODES = [
  { t: 'REAL WORLD', c: '#4FA85A', d: 'Your actual neighbourhood becomes a pixel map. See plants other people recorded nearby, walk to them, log what you find, and claim blocks from rival explorers.' },
  { t: 'ADVENTURE', c: '#D9843C', d: 'A story RPG you can play anywhere. Befriend native plants, battle invasive Blight, beat the Everbloom crew and restore four habitats.' },
  { t: 'REAL SCIENCE', c: '#299FA1', d: 'Logs are checked against real sightings, season and field marks. Strong evidence counts at once. Unknown plants go to the community to name.' },
];
const STEPS = [['1', 'Open the map', 'Allow location to see real plant hotspots near you. Or just try the demo.'], ['2', 'Find a plant', 'Walk to a hotspot, or open your Dex and see what is in season.'], ['3', 'Prove it', 'Tick the field marks, add a photo, and watch the evidence meter fill.'], ['4', 'Level up', 'Earn XP, open the daily chest, and use the loot in Adventure.']];

export function LandingScreen() {
  const { width } = useWindowDimensions();
  const router = useRouter();
  const wide = width >= 900;
  const w = Math.max(320, width);
  const [visitors, setVisitors] = useState<string | null>(null);
  useEffect(() => { void fetchVisitorCount().then(setVisitors); }, []);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); router.push('/play'); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router]);
  const play = () => router.push('/play');
  const col = wide ? 1000 : Math.min(560, width - 32);

  return (
    <ScrollView style={s.page} contentContainerStyle={{ alignItems: 'center' }} showsVerticalScrollIndicator={false}>
      <Head><title>PlantDex: a pixel nature game</title></Head>
      <View style={[s.hero, { width: w, height: HERO_H }]}>
        <Scene w={w} />
        <View style={[s.nav, { width: Math.min(w - 24, 1100) }]}>
          <Text style={s.navLogo}>PLANTDEX</Text>
          <View style={s.navRight}>
            {wide && <Text style={s.navLink} onPress={() => { /* scroll target below */ }}>FREE · NO ACCOUNT</Text>}
            <Pressable accessibilityRole="button" accessibilityLabel="Play" onPress={play}><PixelBox t={2} depth={1} padding={7} fill={px.cream}><Text style={s.navBtn}>PLAY</Text></PixelBox></Pressable>
          </View>
        </View>
        <View style={[s.heroText, { width: col, alignItems: wide ? 'flex-start' : 'center' }]}>
          <Title big={wide} />
          <View style={{ marginTop: 22 }}><PlayButton big={wide} onPress={play} /></View>
          <Text style={s.hint}>Press Enter to start · Works on phones and desktops</Text>
        </View>
      </View>

      <View style={[s.section, { width: col }]}>
        <Text style={s.h2}>THREE WAYS TO PLAY</Text>
        <View style={[s.cards, wide && { flexDirection: 'row' }]}>
          {MODES.map((m) => <View key={m.t} style={wide ? { flex: 1 } : undefined}>
            <PixelBox padding={12} style={{ flex: 1 }}>
              <View style={[s.bar, { backgroundColor: m.c }]} />
              <Text style={s.h3}>{m.t}</Text>
              <Text style={s.p}>{m.d}</Text>
            </PixelBox>
          </View>)}
        </View>
      </View>

      <View style={[s.band, { width: w }]}>
        <View style={[s.section, { width: col }]}>
          <Text style={[s.h2, { color: '#FFF3D2' }]}>HOW IT WORKS</Text>
          <View style={[s.cards, wide && { flexDirection: 'row' }]}>
            {STEPS.map(([n, t, d]) => <View key={n} style={wide ? { flex: 1 } : undefined}>
              <PixelBox padding={12} fill="#FFF8E6" style={{ flex: 1 }}>
                <Text style={s.step}>{n}</Text>
                <Text style={s.h3}>{t}</Text>
                <Text style={s.p}>{d}</Text>
              </PixelBox>
            </View>)}
          </View>
        </View>
      </View>

      <View style={[s.section, { width: col }]}>
        <Text style={s.h2}>PLAYING FOR REAL SCIENCE</Text>
        <PixelBox padding={14}>
          <Text style={s.p}>Every plant you record helps map where species grow. PlantDex shows you real, community-verified sightings from iNaturalist, so players are guided toward places with living vegetation, and your own logs are weighed by evidence, not just clicks.</Text>
          <View style={s.facts}>
            {[[`${SPECIES.length}`, 'plants to find'], ['4', 'habitats to restore'], ['0', 'accounts needed']].map(([n, l]) => <View key={l} style={s.fact}><Text style={s.factN}>{n}</Text><Text style={s.factL}>{l}</Text></View>)}
          </View>
        </PixelBox>
        <View style={{ alignItems: 'center', marginTop: 26 }}><PlayButton big={wide} onPress={play} /></View>
        {visitors && <Text style={s.visitors}>{visitors} explorers have played so far</Text>}
      </View>

      <View style={[s.footer, { width: w }]}>
        <Text style={s.fp}>No account. No cookies. Your progress stays in your browser, and you can save a backup file from the Profile tab to move it to another device.</Text>
        <Text style={s.fp}>We count visits anonymously, with no personal data and no tracking across sites, to study how people use the game. If your browser sends Do Not Track, we do not count you. Your location is rounded to about 1 km before it is used for plant data.</Text>
        <Text style={s.fp}>Plant sightings and photos: iNaturalist community (research-grade observations). Wind: Open-Meteo. Map: OpenFreeMap and OpenStreetMap contributors. Story and characters are fiction; plant facts are for learning, never eat a wild plant.</Text>
        <Link href="/play" style={{ textDecorationLine: 'none' as const }}><Text style={s.footLink}>PLAY NOW</Text></Link>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FFF3D2' }, abs: { position: 'absolute' },
  scene: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  hero: { alignItems: 'center', overflow: 'hidden' },
  nav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 14, paddingHorizontal: 6 },
  navLogo: { fontFamily: pixelFont, fontSize: 24, color: '#FFF3D2', textShadowColor: '#14231B', textShadowOffset: { width: 3, height: 3 }, textShadowRadius: 0 },
  navRight: { flexDirection: 'row', alignItems: 'center', gap: 16 }, navLink: { fontFamily: pixelFont, fontSize: 14, color: '#14231B' }, navBtn: { fontFamily: pixelFont, fontSize: 16, color: px.ink },
  heroText: { position: 'absolute', top: 86 },
  title: { fontFamily: pixelFont, fontSize: 54, color: '#FFF3D2', textShadowColor: '#14231B', textShadowOffset: { width: 5, height: 5 }, textShadowRadius: 0, letterSpacing: 3 },
  titleBig: { fontSize: 92, letterSpacing: 5, textShadowOffset: { width: 7, height: 7 } },
  tag: { fontFamily: pixelFont, fontSize: 17, lineHeight: 22, color: '#14231B', marginTop: 8, maxWidth: 560, backgroundColor: 'rgba(255,243,210,0.82)', paddingHorizontal: 8, paddingVertical: 4, alignSelf: 'flex-start' },
  playText: { fontFamily: pixelFont, fontSize: 24, color: px.ink, paddingHorizontal: 18, textAlign: 'center' },
  hint: { fontFamily: pixelFont, fontSize: 14, color: '#14231B', marginTop: 12, backgroundColor: 'rgba(255,243,210,0.82)', paddingHorizontal: 6, paddingVertical: 2 },
  section: { paddingVertical: 38, paddingHorizontal: 4 }, band: { backgroundColor: '#2F7A4B', alignItems: 'center' },
  h2: { fontFamily: pixelFont, fontSize: 28, color: px.ink, textAlign: 'center', marginBottom: 20, letterSpacing: 1 },
  cards: { gap: 14 }, bar: { height: 8, marginBottom: 10 },
  h3: { fontFamily: pixelFont, fontSize: 19, color: px.ink, marginBottom: 6 }, p: { fontFamily: pixelFontRegular, fontSize: 16, lineHeight: 22, color: px.ink },
  step: { fontFamily: pixelFont, fontSize: 40, color: '#D9843C', marginBottom: 2 },
  facts: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 18 }, fact: { alignItems: 'center' }, factN: { fontFamily: pixelFont, fontSize: 38, color: '#2F7A4B' }, factL: { fontFamily: pixelFont, fontSize: 14, color: px.inkSoft },
  visitors: { fontFamily: pixelFont, fontSize: 15, color: px.inkSoft, textAlign: 'center', marginTop: 16 },
  footer: { backgroundColor: '#1F3A2B', alignItems: 'center', paddingVertical: 34, paddingHorizontal: 20, gap: 12 },
  fp: { fontFamily: pixelFontRegular, fontSize: 14, lineHeight: 20, color: '#C9E3CF', maxWidth: 720, textAlign: 'center' }, footLink: { fontFamily: pixelFont, fontSize: 18, color: '#F5B83D', marginTop: 6 },
});
