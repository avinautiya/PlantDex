import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { crispImage, pixelFont } from '../../design/pixel';
import { PlantSprite } from '../dex/PlantSprite';
import { speciesOf } from './stats';
import { AVATARS, type AvatarId } from '../world/PlayerAvatar';
import { visibleEntities, type Entity, type GameMap, type Pickup } from './maps';
import { REGIONS } from './encounter';
import type { Cond } from './script';
import { MapSvg, PickupSprite, TILE, type Mood } from './tiles';
import { WindLayer } from '../../components/WindLayer';
import type { Spawn } from './spawns';
import type { Dir, RegionId } from './types';

/** Each place has its own weather: the open prairie is breezy, the woods are sheltered. */
const WIND: Record<string, { from: number; strength: number }> = { prairie: { from: 200, strength: 0.75 }, timbers: { from: 240, strength: 0.25 }, creek: { from: 160, strength: 0.4 }, town: { from: 300, strength: 0.5 }, seedhaven: { from: 220, strength: 0.35 } };
const SHEET_FRAMES = [0, 1, 2, 3, 7, 6, 5, 4];
export const STEP_MS = 140;
const PAD_TOP = 100, PAD_BOTTOM = 180;

function Sprite({ avatarId, frame, flip }: { avatarId: AvatarId; frame: number; flip?: boolean }) {
  const a = AVATARS.find((x) => x.id === avatarId) ?? AVATARS[0];
  return (
    <View style={[styles.cell, flip && { transform: [{ scaleX: -1 }] }]}>
      <Image source={a.source} resizeMethod="scale" style={[styles.sheet, crispImage, { left: -(frame % 4) * TILE, top: -Math.floor(frame / 4) * TILE }]} />
    </View>
  );
}

function SpawnView({ sp }: { sp: Spawn }) {
  const x = useSharedValue(sp.x * TILE), y = useSharedValue(sp.y * TILE), bob = useSharedValue(0);
  useEffect(() => {
    x.value = withTiming(sp.x * TILE, { duration: 600, easing: Easing.linear });
    y.value = withTiming(sp.y * TILE, { duration: 600, easing: Easing.linear });
    bob.value = withTiming(1, { duration: 0 });
  }, [sp.x, sp.y, x, y, bob]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
  const hop = useAnimatedStyle(() => ({ transform: [{ translateY: Math.round(((x.value + y.value) / 6) % 2) * -3 }] }));
  return (
    <Animated.View style={[styles.abs, { left: 0, top: 0, width: TILE, height: TILE, alignItems: 'center', justifyContent: 'center' }, st]}>
      <View style={[styles.ring, { borderColor: sp.rare ? '#F5B83D' : sp.kind === 'native' ? '#3FD07A' : '#E0533F', backgroundColor: sp.rare ? 'rgba(245,184,61,0.3)' : sp.kind === 'native' ? 'rgba(63,208,122,0.22)' : 'rgba(224,83,63,0.25)' }]} />
      <Animated.View style={hop}><PlantSprite species={speciesOf(sp.speciesId)} size={32} /></Animated.View>
    </Animated.View>
  );
}

const CRITTER = ['#FF8FB1', '#FFE066', '#B79CFF', '#FFFFFF', '#6EC4E8'];
/** A butterfly or bird that drifts around. Purely visual. */
function Critter({ w, h, i }: { w: number; h: number; i: number }) {
  const x = useSharedValue((i * 97) % Math.max(w - 8, 1)), y = useSharedValue((i * 151) % Math.max(h - 8, 1));
  useEffect(() => {
    const t = setInterval(() => {
      x.value = withTiming(Math.max(0, Math.min(w - 8, x.value + (Math.random() - 0.5) * 220)), { duration: 1800, easing: Easing.inOut(Easing.quad) });
      y.value = withTiming(Math.max(0, Math.min(h - 8, y.value + (Math.random() - 0.5) * 220)), { duration: 1800, easing: Easing.inOut(Easing.quad) });
    }, 1900 + i * 130);
    return () => clearInterval(t);
  }, [w, h, i, x, y]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
  const flap = useSharedValue(0);
  useEffect(() => { const t = setInterval(() => { flap.value = flap.value ? 0 : 1; }, 160 + i * 20); return () => clearInterval(t); }, [flap, i]);
  const wing = useAnimatedStyle(() => ({ height: flap.value ? 3 : 7 }));
  return <Animated.View pointerEvents="none" style={[styles.abs, { left: 0, top: 0 }, st]}><Animated.View style={[{ width: 9, backgroundColor: CRITTER[i % CRITTER.length], borderWidth: 1, borderColor: '#14231B' }, wing]} /></Animated.View>;
}

// ---------------------------------------------------------------- life: one shared clock drives every idle motion

/** Bobs its children on the shared clock; `phase` keeps neighbours out of step. */
function Bob({ t, phase, amp, children }: { t: SharedValue<number>; phase: number; amp: number; children: React.ReactNode }) {
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: Math.round(Math.sin((t.value + phase) * Math.PI * 2) * amp) }] }));
  return <Animated.View style={st}>{children}</Animated.View>;
}

/** A four-point twinkle, used on items and treasure so they catch the eye from across the map. */
function Sparkle({ t, phase, x, y, color = '#FFFFFF' }: { t: SharedValue<number>; phase: number; x: number; y: number; color?: string }) {
  const st = useAnimatedStyle(() => { const v = (Math.sin((t.value * 2 + phase) * Math.PI * 2) + 1) / 2; return { opacity: 0.15 + v * 0.85, transform: [{ scale: 0.6 + v * 0.6 }] }; });
  return <Animated.View pointerEvents="none" style={[styles.abs, { left: x - 5, top: y - 5, width: 10, height: 10 }, st]}>
    <View style={[styles.abs, { left: 4, top: 0, width: 2, height: 10, backgroundColor: color }]} />
    <View style={[styles.abs, { left: 0, top: 4, width: 10, height: 2, backgroundColor: color }]} />
  </Animated.View>;
}

/** A soft pulsing halo under something worth walking to. */
function Glow({ t, x, y, color }: { t: SharedValue<number>; x: number; y: number; color: string }) {
  const st = useAnimatedStyle(() => { const v = (Math.sin(t.value * Math.PI * 4) + 1) / 2; return { opacity: 0.25 + v * 0.45, transform: [{ scale: 0.85 + v * 0.25 }] }; });
  return <Animated.View pointerEvents="none" style={[styles.abs, { left: x + 2, top: y + 18, width: TILE - 4, height: 14, borderRadius: 14, backgroundColor: color }, st]} />;
}

/** Fireflies: drift slowly and blink. */
function Firefly({ w, h, i }: { w: number; h: number; i: number }) {
  const x = useSharedValue((i * 131) % Math.max(w - 6, 1)), y = useSharedValue((i * 89) % Math.max(h - 6, 1)), o = useSharedValue(0);
  useEffect(() => {
    o.value = withRepeat(withSequence(withTiming(1, { duration: 700 + (i % 5) * 140 }), withTiming(0.1, { duration: 900 + (i % 3) * 200 })), -1, true);
    const tm = setInterval(() => {
      x.value = withTiming(Math.max(0, Math.min(w - 6, x.value + (Math.random() - 0.5) * 90)), { duration: 2600, easing: Easing.inOut(Easing.sin) });
      y.value = withTiming(Math.max(0, Math.min(h - 6, y.value + (Math.random() - 0.5) * 90)), { duration: 2600, easing: Easing.inOut(Easing.sin) });
    }, 2700 + i * 90);
    return () => clearInterval(tm);
  }, [w, h, i, x, y, o]);
  const st = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateX: x.value }, { translateY: y.value }] }));
  return <Animated.View pointerEvents="none" style={[styles.abs, styles.firefly, { left: 0, top: 0 }, st]} />;
}

/** People: idle bob, glance around, and walk smoothly when they wander to a new tile. */
function EntityView({ e, t, i, flipBase, alert }: { e: Entity; t: SharedValue<number>; i: number; flipBase: boolean; alert: boolean }) {
  const x = useSharedValue(e.x * TILE), y = useSharedValue(e.y * TILE);
  const [flip, setFlip] = useState(flipBase);
  const lastX = useRef(e.x);
  useEffect(() => {
    if (e.x !== lastX.current) { setFlip(e.x < lastX.current); lastX.current = e.x; }
    x.value = withTiming(e.x * TILE, { duration: 420, easing: Easing.linear });
    y.value = withTiming(e.y * TILE, { duration: 420, easing: Easing.linear });
  }, [e.x, e.y, x, y]);
  useEffect(() => { const tm = setInterval(() => { if (Math.random() < 0.35) setFlip((f) => !f); }, 2600 + i * 370); return () => clearInterval(tm); }, [i]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
  return <Animated.View style={[styles.abs, { left: 0, top: 0 }, st]}>
    <Bob t={t} phase={i * 0.17} amp={1.5}><Sprite avatarId={e.avatar} frame={0} flip={flip} /></Bob>
    {e.crew && <View style={styles.cap} />}
    {alert && <View style={styles.bang}><Text style={styles.bangText}>!</Text></View>}
  </Animated.View>;
}

export type Pop = { id: number; x: number; y: number; kind: 'text' | 'rustle'; text?: string; color?: string };
/** One-shot effects: floating reward text and grass rustle. */
function PopView({ p }: { p: Pop }) {
  const k = useSharedValue(0);
  useEffect(() => { k.value = withTiming(1, { duration: p.kind === 'text' ? 900 : 380, easing: Easing.out(Easing.quad) }); }, [k, p.kind]);
  const txt = useAnimatedStyle(() => ({ opacity: 1 - k.value * k.value, transform: [{ translateY: -k.value * 30 }] }));
  const l1 = useAnimatedStyle(() => ({ opacity: 1 - k.value, transform: [{ translateX: -k.value * 14 }, { translateY: -k.value * 10 + k.value * k.value * 12 }] }));
  const l2 = useAnimatedStyle(() => ({ opacity: 1 - k.value, transform: [{ translateX: k.value * 3 }, { translateY: -k.value * 14 + k.value * k.value * 12 }] }));
  const l3 = useAnimatedStyle(() => ({ opacity: 1 - k.value, transform: [{ translateX: k.value * 14 }, { translateY: -k.value * 10 + k.value * k.value * 12 }] }));
  if (p.kind === 'text') return <Animated.View pointerEvents="none" style={[styles.abs, { left: p.x * TILE - 40, top: p.y * TILE - 16, width: TILE + 80, alignItems: 'center' }, txt]}><Text style={[styles.popText, { color: p.color ?? '#FFFFFF' }]}>{p.text}</Text></Animated.View>;
  return <View pointerEvents="none" style={[styles.abs, { left: p.x * TILE + 14, top: p.y * TILE + 18 }]}>
    {[l1, l2, l3].map((st, n) => <Animated.View key={n} style={[styles.abs, styles.leaf, st]} />)}
  </View>;
}

type Props = {
  map: GameMap;
  x: number; y: number; dir: Dir; moving: boolean;
  /** Changing this snaps the camera instead of walking (map change, load). */
  snapKey: string;
  avatarId: AvatarId;
  opened: ReadonlySet<string>;
  /** Habitats whose Blight Lord is beaten: their boss tile shows the saved guardian instead. */
  restored: RegionId[];
  show: (c?: Cond) => boolean;
  spawns: Spawn[];
  pickups: Pickup[];
  /** Tile the objective arrow points at. */
  marker: { x: number; y: number } | null;
  /** Trainer currently shouting "!" at the player. */
  alert?: string | null;
  /** Draw everything bigger (desktop). Pixel art is scaled with nearest-neighbour, so it stays crisp. */
  scale?: number;
  /** Unopened chests and key objects that should sparkle. */
  treasure?: { x: number; y: number }[];
  pops?: Pop[];
  /** Space the HUD (top) and the on-screen controls (bottom) cover; the camera keeps the player clear of it. */
  insets?: { top: number; bottom: number };
};

export function WorldView({ map, x, y, dir, moving, snapKey, avatarId, opened, restored, show, spawns, pickups, marker, alert, treasure = [], pops = [], scale = 1, insets = { top: PAD_TOP, bottom: PAD_BOTTOM } }: Props) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const px = useSharedValue(x * TILE), py = useSharedValue(y * TILE);
  const lastSnap = useRef(snapKey);
  const [frame, setFrame] = useState(0);
  const mw = map.w * TILE, mh = map.h * TILE;
  const t = useSharedValue(0);
  useEffect(() => { t.value = withRepeat(withTiming(1, { duration: 2400, easing: Easing.linear }), -1, false); }, [t]);
  const mood: Mood = !map.region || map.indoor ? 'normal' : restored.includes(map.region) ? 'bloom' : 'blight';
  const openedKey = [...opened].filter((k) => k.startsWith(`${map.id}:`)).sort().join('|');

  useEffect(() => {
    if (lastSnap.current !== snapKey) { lastSnap.current = snapKey; px.value = x * TILE; py.value = y * TILE; return; }
    px.value = withTiming(x * TILE, { duration: STEP_MS, easing: Easing.linear });
    py.value = withTiming(y * TILE, { duration: STEP_MS, easing: Easing.linear });
  }, [x, y, snapKey, px, py]);

  useEffect(() => {
    if (!moving) return;
    const t = setInterval(() => setFrame((f) => (f + 1) % SHEET_FRAMES.length), 90);
    return () => clearInterval(t);
  }, [moving]);

  const cam = useAnimatedStyle(() => {
    const sw = mw * scale, sh = mh * scale;
    const cx = sw <= size.w ? (size.w - sw) / 2 : Math.min(0, Math.max(size.w - sw, size.w / 2 - (px.value + TILE / 2) * scale));
    const free = Math.max(TILE, size.h - insets.top - insets.bottom);
    // small rooms sit centred between the HUD and the controls; big maps follow the player
    const cy = sh <= free ? insets.top + (free - sh) / 2 : Math.min(insets.top, Math.max(size.h - sh - insets.bottom, insets.top + free / 2 - (py.value + TILE / 2) * scale));
    return { transform: [{ translateX: cx }, { translateY: cy }, { scale }] };
  });
  const me = useAnimatedStyle(() => ({ transform: [{ translateX: px.value }, { translateY: py.value }] }));

  return (
    <View style={styles.view} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <Animated.View style={[{ width: mw, height: mh, transformOrigin: '0 0' } as object, cam]}>
        <MapSvg map={map} opened={opened} openedKey={openedKey} mood={mood} />
        {visibleEntities(map, show).map((e, idx) => {
          if (e.kind === 'boss') {
            const saved = e.region && restored.includes(e.region);
            const sp = speciesOf(saved ? REGIONS[e.region as RegionId].guardian : e.sprite ?? 'tallow');
            const big = e.id === 'heart';
            return <View key={e.id} style={[styles.abs, { left: e.x * TILE - (big ? 36 : 9), top: e.y * TILE - (big ? 60 : 22) }]}><PlantSprite species={sp} size={big ? 108 : 54} /></View>;
          }
          return <EntityView key={e.id} e={e} t={t} i={idx} flipBase={e.x > map.w / 2} alert={alert === e.id} />;
        })}
        {treasure.map((c, i) => <View key={`tr${c.x},${c.y}`} pointerEvents="none"><Glow t={t} x={c.x * TILE} y={c.y * TILE} color="#F5D58A" /><Sparkle t={t} phase={i * 0.3} x={c.x * TILE + 28} y={c.y * TILE + 6} color="#FFF6C8" /><Sparkle t={t} phase={i * 0.3 + 0.5} x={c.x * TILE + 6} y={c.y * TILE + 14} color="#FFF6C8" /></View>)}
        {pickups.map((p, i) => <View key={p.id} pointerEvents="none">
          <Glow t={t} x={p.x * TILE} y={p.y * TILE} color={p.kind === 'lore' ? '#F5D58A' : p.kind === 'dew' ? '#9FE3FF' : '#FFE066'} />
          <View style={[styles.abs, { left: p.x * TILE, top: p.y * TILE }]}><Bob t={t} phase={i * 0.13} amp={3}><PickupSprite kind={p.kind} /></Bob></View>
          <Sparkle t={t} phase={i * 0.21} x={p.x * TILE + 27} y={p.y * TILE + 7} />
        </View>)}
        {spawns.map((sp) => <SpawnView key={sp.id} sp={sp} />)}
        {map.region && !map.indoor && Array.from({ length: 9 }, (_, i) => <Critter key={`${map.id}${i}`} w={mw} h={mh} i={i} />)}
        {!map.indoor && Array.from({ length: map.region === 'prairie' ? 8 : 14 }, (_, i) => <Firefly key={`ff${map.id}${i}`} w={mw} h={mh} i={i} />)}
        {pops.map((p) => <PopView key={p.id} p={p} />)}
        {marker && <View style={[styles.abs, { left: marker.x * TILE + TILE / 2 - 9, top: marker.y * TILE - 26 }]} pointerEvents="none"><Bob t={t} phase={0} amp={4}><View style={styles.marker} /></Bob></View>}
        <Animated.View style={[styles.abs, { left: 0, top: 0 }, me]}>
          <Sprite avatarId={avatarId} frame={moving ? SHEET_FRAMES[frame] : 0} flip={dir === 'left'} />
        </Animated.View>
      </Animated.View>
      {!map.indoor && <WindLayer fromDeg={(WIND[map.region ?? map.id] ?? WIND.seedhaven).from} strength={(WIND[map.region ?? map.id] ?? WIND.seedhaven).strength * (mood === 'bloom' ? 0.6 : 1)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  view: { flex: 1, overflow: 'hidden', backgroundColor: '#14231B' },
  abs: { position: 'absolute' },
  firefly: { width: 5, height: 5, backgroundColor: '#F7F59A', shadowColor: '#F7F59A', shadowOpacity: 1, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
  popText: { fontFamily: pixelFont, fontSize: 15, textShadowColor: '#14231B', textShadowRadius: 0, textShadowOffset: { width: 2, height: 2 } },
  leaf: { width: 5, height: 4, backgroundColor: '#3E8A3A' },
  cap: { position: 'absolute', left: 9, top: 1, width: 18, height: 6, backgroundColor: '#D8442B', borderWidth: 2, borderColor: '#5E1A10' },
  bang: { position: 'absolute', left: 9, top: -26, width: 18, height: 22, backgroundColor: '#FFFFFF', borderWidth: 3, borderColor: '#14231B', alignItems: 'center', justifyContent: 'center' },
  bangText: { fontSize: 14, fontWeight: '900', color: '#D8442B', lineHeight: 16 },
  ring: { position: 'absolute', left: 1, right: 1, bottom: 1, height: 14, borderWidth: 3, borderRadius: 14 },
  marker: { width: 18, height: 18, backgroundColor: '#F5B83D', borderWidth: 3, borderColor: '#14231B', transform: [{ rotate: '45deg' }] },
  cell: { width: TILE, height: TILE, overflow: 'hidden' },
  sheet: { position: 'absolute', width: 144, height: 72 },
});
