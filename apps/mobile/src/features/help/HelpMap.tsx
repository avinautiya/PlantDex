import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { PixelBox } from '../../components/PixelBox';
import { PixelIcon, type IconName } from '../../components/PixelIcon';
import { crispSvg, pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { Scrim } from '../rpg/Overlays';

// ---------------------------------------------------------------- pixel art

const rows = (g: string[]) => g.map((r) => [...r]);
const GLYPHS = {
  help: rows(['.XXX.', 'X...X', '....X', '...X.', '..X..', '.....', '..X..']),
  orb: rows(['..XXXX..', '.X....X.', 'X..XX..X', 'X.XXXX.X', 'X.XXXX.X', 'X..XX..X', '.X....X.', '..XXXX..']),
  hex: rows(['..XXXX..', '.X....X.', 'X..XX..X', 'X.X..X.X', 'X.X..X.X', 'X..XX..X', '.X....X.', '..XXXX..']),
  chest: rows(['..XXXX..', '.XXXXXX.', 'XXXXXXXX', 'X......X', 'XXX..XXX', 'X..XX..X', 'X......X', 'XXXXXXXX']),
  wind: rows(['XXXXX...', '.....X..', 'XXXXXXX.', '.......X', '..XXXXX.', '.X......', 'XXXXXX..', '........']),
  flag: rows(['X.......', 'XXXXXX..', 'XXXXXXX.', 'XXXXXX..', 'X.......', 'X.......', 'X.......', 'XXX.....']),
} as const;
type Glyph = keyof typeof GLYPHS;

function Pix({ g, size, color, shadow }: { g: Glyph; size: number; color: string; shadow?: string }) {
  const grid = GLYPHS[g], w = grid[0].length, h = grid.length;
  const cells = (c: string, dx: number, dy: number) => grid.flatMap((r, y) => r.map((v, x) => (v === 'X' ? <Rect key={`${c}${x}-${y}`} x={x + dx} y={y + dy} width={1.02} height={1.02} fill={c} /> : null)));
  return <Svg width={size} height={(size * (h + 1)) / (w + 1)} viewBox={`0 0 ${w + 1} ${h + 1}`} style={crispSvg}>{shadow ? cells(shadow, 1, 1) : null}{cells(color, 0, 0)}</Svg>;
}

/** The pixel gray-and-white question mark that opens the guide. */
export function HelpButton({ onPress }: { onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel="How to play" onPress={onPress} hitSlop={6}>
    <PixelBox t={2} depth={1} padding={5} fill="#D5D8E2">
      <View style={s.helpBox}><Pix g="help" size={26} color="#FFFFFF" shadow="#6B6F80" /></View>
    </PixelBox>
  </Pressable>;
}

// ---------------------------------------------------------------- content

export type Destination = { nav: 'MAP' | 'DEX' | 'SCAN' | 'QUESTS' | 'PROFILE' | 'RANKS'; mode?: 'field' | 'adventure' };
type Spot = { id: string; label: string; icon: { icon: IconName } | { glyph: Glyph }; title: string; body: string[]; go: Destination; goLabel: string; x: number; y: number };

/** Nine landmarks on a winding path, in the order a new player meets them. x and y are percentages of the map. */
export const SPOTS: Spot[] = [
  { id: 'map', label: 'MAP', icon: { icon: 'map' }, x: 17, y: 15, title: 'YOUR MAP', go: { nav: 'MAP', mode: 'field' }, goLabel: 'OPEN THE MAP',
    body: ['The map shows your real surroundings, and your explorer stands where you are.', 'Drag to look around. On a computer, scroll to zoom.'] },
  { id: 'orbs', label: 'ORBS', icon: { glyph: 'orb' }, x: 50, y: 15, title: 'GREEN ORBS', go: { nav: 'MAP', mode: 'field' }, goLabel: 'FIND ORBS',
    body: ['A green orb is a place where people recorded real plants (community data from iNaturalist). A bigger orb means more kinds of plant.', 'Tap an orb to see what grows there, then GUIDE ME for directions. Reaching it earns XP once a day.', 'Look around: orbs load wherever you point the map.'] },
  { id: 'scan', label: 'SCAN', icon: { icon: 'scan' }, x: 83, y: 15, title: 'LOG A PLANT', go: { nav: 'SCAN' }, goLabel: 'OPEN SCAN',
    body: ['Found a plant? Pick it, tick the features you can see, and add a photo. The evidence meter decides your points, and strong evidence is confirmed at once.', 'Not in the list? Search every plant, or log a mystery plant and let others help name it.'] },
  { id: 'wind', label: 'WIND', icon: { glyph: 'wind' }, x: 83, y: 50, title: 'WIND', go: { nav: 'MAP', mode: 'field' }, goLabel: 'SEE THE WIND',
    body: ['Real wind where you are blows across the map.', 'On windy days seeds fly, so it is a good time to hunt dandelions and milkweed.'] },
  { id: 'blocks', label: 'BLOCKS', icon: { glyph: 'hex' }, x: 50, y: 50, title: 'BLOCKS AND RIVALS', go: { nav: 'RANKS' }, goLabel: 'SEE THE RANKS',
    body: ['The map is split into hexagon blocks. Log plants inside a block to claim it from rival explorers.', 'Yellow-taped blocks hold a quest. The trophy at the top shows the leaderboard.'] },
  { id: 'dex', label: 'DEX', icon: { icon: 'dex' }, x: 17, y: 50, title: 'YOUR DEX', go: { nav: 'DEX' }, goLabel: 'OPEN THE DEX',
    body: ['Every plant you find fills your PlantDex. Dark shapes are plants you have not found yet.', 'IN SEASON marks what is out right now. Tap any plant to learn how to spot it.'] },
  { id: 'quests', label: 'QUESTS', icon: { icon: 'quests' }, x: 17, y: 85, title: 'QUESTS', go: { nav: 'QUESTS' }, goLabel: 'SEE QUESTS',
    body: ['Daily and weekly goals refresh by themselves.', 'Finish one and tap CLAIM for bonus points.'] },
  { id: 'chest', label: 'CHEST', icon: { glyph: 'chest' }, x: 50, y: 85, title: 'DAILY CHEST', go: { nav: 'PROFILE' }, goLabel: 'OPEN PROFILE',
    body: ['Do something real today (log a plant, walk, or finish a quest) and open your chest in PROFILE.', 'Seven days in a row builds to a big reward. Level-ups pay out too.'] },
  { id: 'adventure', label: 'STORY', icon: { glyph: 'flag' }, x: 83, y: 85, title: 'ADVENTURE', go: { nav: 'MAP', mode: 'adventure' }, goLabel: 'START ADVENTURE',
    body: ['A story game: befriend native plants, battle the invasive Blight, and restore four habitats.', 'Switch with the REAL WORLD / ADVENTURE buttons (T on a keyboard). Walk with the D-pad or arrow keys. A or Enter talks and searches.', 'Dew, seeds and nectar from real-world rewards help you here.'] },
];

// ---------------------------------------------------------------- the map

function Bounce({ on, children }: { on: boolean; children: React.ReactNode }) {
  const v = useSharedValue(0);
  useEffect(() => { v.value = on ? withRepeat(withSequence(withTiming(1, { duration: 450, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 450, easing: Easing.inOut(Easing.quad) })), -1, true) : withTiming(0, { duration: 120 }); }, [on, v]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: -v.value * 4 }] }));
  return <Animated.View style={st}>{children}</Animated.View>;
}

/** Dotted trail between consecutive landmarks. */
function trail(w: number, h: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < SPOTS.length - 1; i++) {
    const a = SPOTS[i], b = SPOTS[i + 1];
    const ax = (a.x / 100) * w, ay = (a.y / 100) * h, bx = (b.x / 100) * w, by = (b.y / 100) * h;
    const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 14));
    for (let k = 1; k < n; k++) out.push({ x: ax + ((bx - ax) * k) / n, y: ay + ((by - ay) * k) / n });
  }
  return out;
}

/**
 * The in-game guide: a pixel treasure map. Tap a landmark to learn that part of the game, then jump straight to it.
 * `first` is the welcome version shown once on a player's first visit.
 */
export function HelpMap({ first, accent, onGo, onClose }: { first: boolean; accent: string; onGo: (d: Destination) => void; onClose: () => void }) {
  const { height } = useWindowDimensions();
  const [sel, setSel] = useState(first ? '' : 'map');
  const [size, setSize] = useState({ w: 0, h: 0 });
  const spot = SPOTS.find((x) => x.id === sel);
  const dots = useMemo(() => (size.w ? trail(size.w, size.h) : []), [size]);
  return (
    <Scrim style={{ zIndex: 30 }}>
      <PixelBox padding={10} fill="#F1E0B0">
        <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: Math.max(300, Math.min(700, height - 140)) }}>
          <Text style={s.title}>{first ? 'WELCOME TO PLANTDEX' : 'HOW PLANTDEX WORKS'}</Text>
          <Text style={s.sub}>{first ? 'Find real plants near you, prove what you saw, and earn rewards that power a story adventure. Tap the map to learn each part.' : 'Tap a landmark on the map to learn how it works.'}</Text>

          <View style={[s.map, { height: height < 800 ? 270 : 330 }]} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
            {/* ground texture */}
            {Array.from({ length: 26 }, (_, i) => <View key={`g${i}`} style={[s.abs, { left: `${(i * 37) % 96}%`, top: `${(i * 53) % 94}%`, width: 5, height: 9, backgroundColor: i % 2 ? '#8FCB62' : '#7DBE55' }]} />)}
            {dots.map((d, i) => <View key={`d${i}`} style={[s.abs, s.dot, { left: d.x - 3, top: d.y - 3 }]} />)}
            {SPOTS.map((p) => {
              const on = p.id === sel;
              return (
                <View key={p.id} style={[s.node, { left: `${p.x}%`, top: `${p.y}%` }]}>
                  <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${p.title}: learn more`} onPress={() => setSel(p.id)} hitSlop={8}>
                    <Bounce on={on || (first && !sel && p.id === 'map')}>
                      <PixelBox t={2} depth={on ? 0 : 1} padding={6} fill={on ? px.gold : px.cream}>
                        <View style={s.iconBox}>{'icon' in p.icon ? <PixelIcon name={p.icon.icon} size={26} color={px.ink} /> : <Pix g={p.icon.glyph} size={26} color={p.id === 'orbs' ? '#2F8A4A' : px.ink} />}</View>
                      </PixelBox>
                    </Bounce>
                    <Text style={[s.label, on && { color: '#8A5A12' }]}>{p.label}</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>

          {spot ? (
            <PixelBox padding={10} fill="#FFF8E6" style={{ marginTop: 10 }}>
              <Text style={s.infoTitle}>{spot.title}</Text>
              {spot.body.map((t, i) => <Text key={i} style={s.body}>{t}</Text>)}
              <View style={s.btns}>
                <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={spot.goLabel} onPress={() => onGo(spot.go)}><PixelBox t={2} depth={1} padding={9} fill={accent}><Text style={s.btn}>{spot.goLabel}</Text></PixelBox></Pressable>
              </View>
            </PixelBox>
          ) : <Text style={s.tapHint}>Tap the bouncing signpost to begin.</Text>}
        </ScrollView>
        <Pressable accessibilityRole="button" accessibilityLabel={first ? 'Start playing' : 'Close guide'} onPress={onClose} style={{ marginTop: 10 }}>
          <PixelBox t={2} depth={1} padding={10} fill={first ? px.gold : px.creamDeep}><Text style={[s.btn, { color: px.ink }]}>{first ? 'GOT IT, LET ME PLAY' : 'CLOSE'}</Text></PixelBox>
        </Pressable>
      </PixelBox>
    </Scrim>
  );
}

const s = StyleSheet.create({
  helpBox: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: pixelFont, fontSize: 22, color: px.ink, textAlign: 'center' },
  sub: { fontFamily: pixelFontRegular, fontSize: 15, lineHeight: 20, color: px.inkSoft, textAlign: 'center', marginTop: 6, marginBottom: 10 },
  map: { height: 330, backgroundColor: '#A8DB78', borderWidth: 3, borderColor: px.ink, overflow: 'hidden', position: 'relative' },
  abs: { position: 'absolute' }, dot: { width: 6, height: 6, backgroundColor: '#B98749' },
  node: { position: 'absolute', width: 70, marginLeft: -35, marginTop: -34, alignItems: 'center' },
  iconBox: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: pixelFont, fontSize: 12, color: px.ink, textAlign: 'center', marginTop: 3, backgroundColor: 'rgba(255,248,230,0.85)', paddingHorizontal: 3 },
  infoTitle: { fontFamily: pixelFont, fontSize: 19, color: px.ink, marginBottom: 4 },
  body: { fontFamily: pixelFontRegular, fontSize: 15, lineHeight: 21, color: px.ink, marginTop: 5 },
  btns: { flexDirection: 'row', marginTop: 10 }, btn: { fontFamily: pixelFont, fontSize: 15, color: '#FFFFFF', textAlign: 'center' },
  tapHint: { fontFamily: pixelFont, fontSize: 15, color: px.inkSoft, textAlign: 'center', marginTop: 12 },
});
