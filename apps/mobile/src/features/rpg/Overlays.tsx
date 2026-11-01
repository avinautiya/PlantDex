import { useEffect, useRef, useState } from 'react';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { StoryJournal, TrailBook } from './TrailBook';
import type { CampRecipe } from './fieldbook';
import { decodeDuel, encodeDuel } from './duel';
import { PixelBar } from '../../components/PixelBar';
import { PixelBox } from '../../components/PixelBox';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { PlantSprite } from '../dex/PlantSprite';
import { FORM_LABEL } from '../dex/fieldGuide';
import { KIT_LABEL, habitatClue, type Kit } from './befriend';
import type { Act, Battle } from './battle';
import { REGIONS, REGION_ORDER } from './encounter';
import { ITEMS, itemName } from './items';
import { QUESTS } from './quests';
import { evalCond } from './script';
import { PARTY_MAX, STARTERS, itemCount, type Reward } from './state';
import { DIFFICULTY, bloomLevel, isBloomed, learnsetOf, maxHpOf, speciesOf, typeOf } from './stats';
import type { Companion, Difficulty, Fighter, RpgState, Type } from './types';

export const TYPE_COLOR: Record<Type, string> = { ROOT: '#8C6A3F', LEAF: '#4FA85A', BLOOM: '#D9709A' };
const hpColor = (r: number) => (r > 0.5 ? '#6BC46A' : r > 0.25 ? '#EBB838' : '#E8684A');

/** Overlay panels stay a readable width (620 px) however wide the stage is, and still fill a phone. */
export const MAX_PANEL = 620;
export const gutter = (w: number) => Math.max(6, (w - MAX_PANEL) / 2);
export function Scrim({ children, style }: { children: React.ReactNode; style?: object }) {
  const [w, setW] = useState(0);
  return <View style={[s.scrim, { paddingHorizontal: gutter(w) }, style]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>{children}</View>;
}
export function Btn({ label, onPress, fill, color = '#FFFFFF', flex, disabled, tight }: { label: string; onPress: () => void; fill: string; color?: string; flex?: boolean; disabled?: boolean; /** Narrow tab: less padding, one line. */ tight?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={[flex && { flex: 1 }, { minHeight: tight ? 36 : 44, justifyContent: 'center' }, disabled && { opacity: 0.4 }]}>
      <PixelBox t={2} depth={disabled ? 0 : 1} padding={tight ? 4 : 6} fill={fill}><Text numberOfLines={1} style={[s.btn, { color }, tight && s.btnTight]}>{label}</Text></PixelBox>
    </Pressable>
  );
}
const TypeChip = ({ t }: { t: Type }) => <View style={[s.chip, { backgroundColor: TYPE_COLOR[t] }]}><Text style={s.chipText}>{t}</Text></View>;

export function DialogueBox({ name, line, onNext, last }: { name: string; line: string; onNext: () => void; last: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Continue" onPress={onNext}>
      <PixelBox padding={8} fill={name ? px.cream : '#F2D58A'}>
        {name ? <Text style={s.eyebrow}>{name.toUpperCase()}</Text> : null}
        <Text style={s.line}>{line}</Text>
        <Text style={s.more}>{last ? 'OK' : 'NEXT'}</Text>
      </PixelBox>
    </Pressable>
  );
}

export function StarterView({ accent, onPick }: { accent: string; onPick: (id: string, d: Difficulty) => void }) {
  const [diff, setDiff] = useState<Difficulty>('normal');
  return (
    <Scrim>
      <PixelBox padding={8}>
        <Text style={s.title}>Pick your first companion</Text>
        <View style={s.row}>{STARTERS.map((id) => {
          const sp = speciesOf(id);
          return (
            <Pressable key={id} accessibilityRole="button" accessibilityLabel={`Choose ${sp.common}`} onPress={() => onPick(id, diff)} style={{ flex: 1 }}>
              <PixelBox t={2} depth={1} padding={4} fill={px.creamDeep}>
                <View style={{ alignItems: 'center' }}><PlantSprite species={sp} size={64} /><Text style={s.name}>{sp.common}</Text><TypeChip t={typeOf(id)} /></View>
              </PixelBox>
            </Pressable>
          );
        })}</View>
        <Text style={[s.small, { color: accent }]}>ROOT beats LEAF. LEAF beats BLOOM. BLOOM beats ROOT.</Text>
        <Text style={[s.eyebrow, { marginTop: 8 }]}>DIFFICULTY</Text>
        <View style={s.row}>{(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => <Btn key={d} flex label={DIFFICULTY[d].label} onPress={() => setDiff(d)} fill={d === diff ? accent : px.creamDeep} color={d === diff ? '#FFFFFF' : px.ink} />)}</View>
        <Text style={s.small}>{diff === 'easy' ? 'Foes are a level weaker and softer.' : diff === 'hard' ? 'Foes are 3 levels stronger and tougher. Plan your team.' : 'Foes match the story. Bring a balanced team.'}</Text>
      </PixelBox>
    </Scrim>
  );
}

export function ChoiceBox({ who, prompt, options, accent, onPick }: { who?: string; prompt: string; options: string[]; accent: string; onPick: (i: number) => void }) {
  return (
    <PixelBox padding={8}>
      {who ? <Text style={s.eyebrow}>{who.toUpperCase()}</Text> : null}
      <Text style={s.line}>{prompt}</Text>
      <View style={s.col}>{options.map((o, i) => <Btn key={i} label={o} onPress={() => onPick(i)} fill={i === 0 ? accent : px.creamDeep} color={i === 0 ? '#FFFFFF' : px.ink} />)}</View>
    </PixelBox>
  );
}

export function TitleCard({ text, sub, onDone }: { text: string; sub?: string; onDone: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Continue" onPress={onDone} style={s.title2}>
      <Text style={s.cardSub}>{sub ?? ''}</Text>
      <Text style={s.cardTitle}>{text}</Text>
    </Pressable>
  );
}

export function ShopView({ stock, dew, accent, onBuy, onClose }: { stock: { item: string; price: number }[]; dew: number; accent: string; onBuy: (item: string, price: number) => void; onClose: () => void }) {
  return (
    <Scrim>
      <PixelBox padding={8}>
        <View style={s.rowBetween}><Text style={s.title}>Dewey&apos;s stall</Text><Text style={s.small}>DEW {dew}</Text></View>
        <View style={s.col}>{stock.map((it) => <Btn key={it.item} label={`${itemName(it.item)} · ${it.price} dew`} onPress={() => onBuy(it.item, it.price)} fill={dew >= it.price ? accent : px.creamDeep} color={dew >= it.price ? '#FFFFFF' : px.ink} disabled={dew < it.price} />)}</View>
        <Text style={s.small}>Seed pack heals half. Nectar heals fully.</Text>
        <View style={{ marginTop: 6 }}><Btn label="CLOSE" onPress={onClose} fill={px.creamDeep} color={px.ink} /></View>
      </PixelBox>
    </Scrim>
  );
}

export type BefriendState = { speciesId: string; level: number; options: Kit[]; result?: { ok: boolean; text: string } };
export function BefriendView({ st, accent, onChoose, onClose }: { st: BefriendState; accent: string; onChoose: (k: Kit) => void; onClose: () => void }) {
  const sp = speciesOf(st.speciesId);
  return (
    <Scrim>
      <PixelBox padding={8}>
        <Text style={s.eyebrow}>A WILD PLANT</Text>
        <View style={s.rowC}>
          <PixelBox t={2} depth={0} padding={4} fill="#E8F0C8"><PlantSprite species={sp} size={72} /></PixelBox>
          <View style={{ flex: 1 }}><Text style={s.title}>{sp.common}</Text><Text style={s.small}>LV {st.level} · {typeOf(st.speciesId)}</Text><Text style={s.line}>Grows in: {habitatClue(st.speciesId)}.</Text></View>
        </View>
        {!st.result ? <>
          <Text style={[s.eyebrow, { marginTop: 8 }]}>WHERE SHOULD IT GROW?</Text>
          <View style={s.col}>{st.options.map((k) => <Btn key={k} label={KIT_LABEL[k]} onPress={() => onChoose(k)} fill={px.creamDeep} color={px.ink} />)}</View>
        </> : <>
          <Text style={[s.line, { color: st.result.ok ? '#2E7A3F' : '#B0392A', marginTop: 8 }]}>{st.result.text}</Text>
          <View style={{ marginTop: 6 }}><Btn label="CONTINUE" onPress={onClose} fill={accent} /></View>
        </>}
      </PixelBox>
    </Scrim>
  );
}

function FighterCard({ f, tag, small }: { f: Fighter; tag?: string; small?: boolean }) {
  const chips: { text: string; color: string }[] = [];
  if (f.bloomed) chips.push({ text: '★ BLOOM', color: '#C99421' });
  if (f.status) chips.push({ text: f.status.kind === 'wilt' ? `WILT ${f.status.turns}` : 'TANGLED', color: f.status.kind === 'wilt' ? '#8A5A33' : '#6A6F8C' });
  if (f.atkStage) chips.push({ text: `ATK ${f.atkStage > 0 ? '+' : ''}${f.atkStage}`, color: f.atkStage > 0 ? '#3F9A5A' : '#B0392A' });
  if (f.defStage) chips.push({ text: `DEF ${f.defStage > 0 ? '+' : ''}${f.defStage}`, color: f.defStage > 0 ? '#3F9A5A' : '#B0392A' });
  return (
    <PixelBox t={2} depth={1} padding={5} fill={px.cream}>
      <View style={s.rowC}>
        <PixelBox t={2} depth={0} padding={2} fill="#E8F0C8"><PlantSprite species={speciesOf(f.speciesId)} size={small ? 44 : 60} /></PixelBox>
        <View style={{ flex: 1 }}>
          <View style={s.rowBetween}><Text style={s.name}>{f.name}</Text><Text style={s.small}>LV {f.level}</Text></View>
          <View style={s.chipRow}><TypeChip t={f.type} />{tag ? <View style={[s.chip, { backgroundColor: px.coral }]}><Text style={s.chipText}>{tag}</Text></View> : null}{chips.map((c) => <View key={c.text} style={[s.chip, { backgroundColor: c.color }]}><Text style={s.chipText}>{c.text}</Text></View>)}</View>
          <View style={{ marginTop: 3 }}><PixelBar value={f.hp / f.maxHp} color={hpColor(f.hp / f.maxHp)} segments={12} /></View>
          <Text style={s.small}>{f.hp}/{f.maxHp}</Text>
        </View>
      </View>
    </PixelBox>
  );
}

export type BattleUi = { b: Battle; switching: boolean; reward?: Reward; region: string; canRun: boolean; recommended?: number };

/** Sprites facing off on a pixel meadow. */
type Hit = { n: number; dmg: number; heal: boolean };
/** One fighter on the stage: lunges when attacking, shakes and flashes when hit, sinks when it faints. */
function StageSprite({ speciesId, size, hit, lunge, dir, fainted }: { speciesId: string; size: number; hit: Hit; lunge: number; dir: 1 | -1; fainted: boolean }) {
  const shake = useSharedValue(0), flash = useSharedValue(0), push = useSharedValue(0), sink = useSharedValue(0), pop = useSharedValue(1);
  useEffect(() => {
    if (!hit.n) return;
    if (hit.heal) { pop.value = 0; pop.value = withTiming(1, { duration: 900 }); return; }
    shake.value = withSequence(withTiming(-6, { duration: 50 }), withTiming(6, { duration: 50 }), withTiming(-4, { duration: 50 }), withTiming(4, { duration: 50 }), withTiming(0, { duration: 50 }));
    flash.value = withSequence(withTiming(0.85, { duration: 60 }), withTiming(0, { duration: 260 }));
    pop.value = 0; pop.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) });
  }, [hit, shake, flash, pop]);
  useEffect(() => { if (!lunge) return; push.value = withSequence(withTiming(dir * 18, { duration: 90 }), withTiming(0, { duration: 160 })); }, [lunge, dir, push]);
  useEffect(() => { sink.value = withTiming(fainted ? 1 : 0, { duration: 450 }); }, [fainted, sink]);
  const body = useAnimatedStyle(() => ({ opacity: 1 - sink.value * 0.75, transform: [{ translateX: shake.value + push.value }, { translateY: sink.value * 22 }] }));
  const white = useAnimatedStyle(() => ({ opacity: flash.value }));
  const num = useAnimatedStyle(() => ({ opacity: pop.value < 1 ? 1 - pop.value * pop.value : 0, transform: [{ translateY: -pop.value * 34 }] }));
  return <View>
    <Animated.View style={body}>
      <PlantSprite species={speciesOf(speciesId)} size={size} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF', borderRadius: size }, white]} />
    </Animated.View>
    {hit.n > 0 && <Animated.View pointerEvents="none" style={[s.abs, { top: 0, left: 0, right: 0, alignItems: 'center' }, num]}><Text style={[s.dmg, hit.heal && { color: '#7BE07B' }]}>{hit.heal ? `+${hit.dmg}` : `-${hit.dmg}`}</Text></Animated.View>}
  </View>;
}

function Stage({ foeSprite, allySprite, boss, foeHit, allyHit, foeFainted, allyFainted }: { foeSprite: string; allySprite: string; boss: boolean; foeHit: Hit; allyHit: Hit; foeFainted: boolean; allyFainted: boolean }) {
  const intro = useSharedValue(0);
  useEffect(() => { intro.value = withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }); }, [intro]);
  const zoom = useAnimatedStyle(() => ({ transform: [{ scale: 1.25 - intro.value * 0.25 }] }));
  const wash = useAnimatedStyle(() => ({ opacity: 1 - intro.value }));
  return (
    <View style={s.stage}>
      <Animated.View style={[StyleSheet.absoluteFill, zoom]}>
      <View style={s.sky} />
      <View style={[s.ground, { top: 56, right: 18, width: 120 }]} /><View style={[s.ground, { bottom: 10, left: 18, width: 140 }]} />
      <View style={[s.abs, { top: boss ? -4 : 6, right: boss ? 14 : 32 }]}><StageSprite speciesId={foeSprite} size={boss ? 112 : 88} hit={foeHit} lunge={allyHit.heal ? 0 : allyHit.n} dir={-1} fainted={foeFainted} /></View>
      <View style={[s.abs, { bottom: 18, left: 34 }]}><StageSprite speciesId={allySprite} size={96} hit={allyHit} lunge={foeHit.heal ? 0 : foeHit.n} dir={1} fainted={allyFainted} /></View>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF' }, wash]} />
    </View>
  );
}

/** Watches a fighter's HP between renders and reports hits and heals as events. */
function useHits(uid: string, hp: number): Hit {
  const last = useRef({ uid, hp });
  const [hit, setHit] = useState<Hit>({ n: 0, dmg: 0, heal: false });
  useEffect(() => {
    const prev = last.current;
    last.current = { uid, hp };
    if (prev.uid !== uid || prev.hp === hp) return;
    setHit((h) => ({ n: h.n + 1, dmg: Math.abs(prev.hp - hp), heal: hp > prev.hp }));
  }, [uid, hp]);
  return hit;
}

export function BattleView({ ui, accent, onAct, onSwitchOpen, onRun, onEnd }: { ui: BattleUi; accent: string; onAct: (a: Act) => void; onSwitchOpen: (open: boolean) => void; onRun: () => void; onEnd: () => void }) {
  const { b } = ui;
  const me = b.allies[b.active], foe = b.foes[b.foe];
  const over = b.phase !== 'choose';
  const full = me.hp >= me.maxHp;
  const foeHit = useHits(foe.uid, foe.hp), allyHit = useHits(me.uid, me.hp);
  const [bw, setBw] = useState(0);
  return (
    <ScrollView style={s.battle} contentContainerStyle={{ gap: 6, flexGrow: 1, paddingHorizontal: gutter(bw) }} showsVerticalScrollIndicator={false} onLayout={(e) => setBw(e.nativeEvent.layout.width)}>
      <Text style={s.eyebrowL}>{ui.region.toUpperCase()}{b.friendly ? ' · FRIENDLY SPAR' : b.boss ? ' · BLIGHT LORD' : ' · BLIGHT'}{ui.recommended ? ` · RECOMMENDED LV ${ui.recommended}` : ''}{b.foes.length > 1 ? ` · FOE ${b.foe + 1}/${b.foes.length}` : ''}</Text>
      <FighterCard f={foe} tag={b.boss ? 'BOSS' : b.friendly ? undefined : 'BLIGHT'} small />
      <Stage foeSprite={foe.speciesId} allySprite={me.speciesId} boss={b.boss} foeHit={foeHit} allyHit={allyHit} foeFainted={foe.hp <= 0} allyFainted={me.hp <= 0} />
      <View style={s.log}>{b.log.slice(-3).map((l, i) => <Text key={i} style={s.logLine}>{l}</Text>)}</View>
      <FighterCard f={me} small />
      <View style={{ flex: 1 }} />
      {over ? (
        <PixelBox padding={8} fill={px.cream}>
          <Text style={s.title}>{b.phase === 'won' ? (b.friendly ? 'Good spar!' : 'Cleared!') : b.friendly ? 'Close match!' : 'You blacked out...'}</Text>
          {b.phase === 'won' && ui.reward && <>
            <Text style={s.line}>+{ui.reward.xp} XP shared · +{ui.reward.dew} dew{ui.reward.gains.some((g) => g.levels) ? ' · LEVEL UP!' : ''}</Text>
            {ui.reward.gains.filter((g) => g.bloomed).map((g) => <Text key={g.uid} style={[s.line, { color: '#8A5A12' }]}>★ A plant on your team has bloomed!</Text>)}
          </>}
          {b.phase === 'lost' && <Text style={s.line}>{b.friendly ? 'Good effort. Your team is tired.' : 'The greenhouse heals your team.'}</Text>}
          <View style={{ marginTop: 6 }}><Btn label="CONTINUE" onPress={onEnd} fill={accent} /></View>
        </PixelBox>
      ) : ui.switching || b.forced ? (
        <PixelBox padding={6} fill={px.cream}>
          <Text style={s.eyebrow}>{b.forced ? 'CHOOSE THE NEXT PLANT' : 'SWITCH TO'}</Text>
          <View style={s.col}>{b.allies.map((a, i) => <Btn key={a.uid} label={`${a.name} L${a.level} ${a.hp}/${a.maxHp}`} disabled={a.hp <= 0 || i === b.active} onPress={() => { onSwitchOpen(false); onAct({ k: 'switch', to: i }); }} fill={px.creamDeep} color={px.ink} />)}</View>
          {!b.forced && <View style={{ marginTop: 4 }}><Btn label="BACK" onPress={() => onSwitchOpen(false)} fill={px.cream} color={px.ink} /></View>}
        </PixelBox>
      ) : (
        <View style={s.menu}>
          <View style={s.moveGrid}>{[0, 1, 2, 3].map((i) => {
            const m = me.moves[i];
            if (!m) return <View key={i} style={[s.moveCell, { opacity: 0.35 }]}><PixelBox t={2} depth={0} padding={6} fill="#2C4A39"><Text style={[s.btn, { color: '#7FA08A' }]}>{i === 1 ? 'LV 4' : i === 2 ? 'LV 8' : 'LV 14'}</Text></PixelBox></View>;
            return <View key={i} style={s.moveCell}><Btn label={`${m.name.toUpperCase()} ${m.left}/${m.pp}`} onPress={() => onAct({ k: 'move', i })} fill={TYPE_COLOR[m.type]} disabled={m.left <= 0} /></View>;
          })}</View>
          <View style={s.row}>
            <Btn flex tight label="GUARD" onPress={() => onAct({ k: 'guard' })} fill={accent} />
            <Btn flex tight label={`HEAL ${me.mends}`} onPress={() => onAct({ k: 'mend' })} fill={accent} disabled={me.mends <= 0 || full} />
            <Btn flex tight label={`SEED ${b.seeds}`} onPress={() => onAct({ k: 'seed' })} fill={px.creamDeep} color={px.ink} disabled={b.seeds <= 0 || full} />
            <Btn flex tight label={`NECTAR ${b.nectar}`} onPress={() => onAct({ k: 'nectar' })} fill={px.creamDeep} color={px.ink} disabled={b.nectar <= 0 || full} />
          </View>
          <View style={s.row}><Btn flex label="SWITCH" onPress={() => onSwitchOpen(true)} fill={px.creamDeep} color={px.ink} disabled={b.allies.filter((a) => a.hp > 0).length < 2} />{ui.canRun && <Btn flex label="RUN" onPress={onRun} fill={px.creamDeep} color={px.ink} />}</View>
        </View>
      )}
    </ScrollView>
  );
}

export type MenuTab = 'TEAM' | 'HERBARIUM' | 'QUESTS' | 'BAG' | 'DUEL' | 'TRAILS' | 'JOURNAL';
export function MenuView({ rpg, accent, tab, onTab, onToggle, onClose, onDuel, onClaim, onCraft }: { rpg: RpgState; accent: string; tab: MenuTab; onTab: (t: MenuTab) => void; onToggle: (uid: string) => void; onClose: () => void; onDuel: (code: string) => void; onClaim: (id: string) => void; onCraft: (id: CampRecipe['id']) => void }) {
  const { height } = useWindowDimensions();
  const [code, setCode] = useState('');
  const bad = code.trim().length > 0 && !decodeDuel(code);
  const active = Object.keys(QUESTS).filter((id) => rpg.quests[id] === 'active');
  const done = Object.keys(QUESTS).filter((id) => rpg.quests[id] === 'done');
  const ownedIds = new Set(rpg.roster.map((c) => c.speciesId));
  const wildflowerQuest = rpg.quests.flowers === 'active';
  const keyItems = Object.keys(ITEMS).filter((id) => ITEMS[id].key && itemCount(rpg, id) > 0);
  return (
    <Scrim>
      <PixelBox padding={8}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>{(['TEAM', 'HERBARIUM', 'TRAILS', 'QUESTS', 'JOURNAL', 'BAG', 'DUEL'] as MenuTab[]).map((t) => <View key={t} style={{ width: '24%' }}><Btn tight label={t === 'HERBARIUM' ? 'PLANTS' : t} onPress={() => onTab(t)} fill={t === tab ? accent : px.creamDeep} color={t === tab ? '#FFFFFF' : px.ink} /></View>)}</View>
        <ScrollView style={{ maxHeight: Math.min(420, Math.max(100, height - 370)), marginTop: 6 }} showsVerticalScrollIndicator>
          {tab === 'TRAILS' && <TrailBook rpg={rpg} accent={accent} onClaim={onClaim} onCraft={onCraft} />}
          {tab === 'JOURNAL' && <StoryJournal rpg={rpg} />}
          {tab === 'TEAM' && rpg.roster.map((c: Companion) => {
            const inParty = rpg.party.includes(c.uid), max = maxHpOf(c.speciesId, c.level);
            return (
              <View key={c.uid} style={s.memberRow}>
                <PlantSprite species={speciesOf(c.speciesId)} size={40} />
                <View style={{ flex: 1 }}><Text style={s.name}>{isBloomed(c.speciesId, c.level) ? '★ ' : ''}{speciesOf(c.speciesId).common}</Text><Text style={s.small}>LV {c.level} · {typeOf(c.speciesId)} · {c.hp}/{max}{isBloomed(c.speciesId, c.level) ? '' : ` · blooms at LV ${bloomLevel(c.speciesId)}`}</Text><Text style={s.small}>{learnsetOf(c.speciesId).map((m) => (m.unlock <= c.level ? m.name : `${m.name} (LV ${m.unlock})`)).join(' · ')}</Text></View>
                <Btn label={inParty ? 'IN TEAM' : 'ADD'} onPress={() => onToggle(c.uid)} fill={inParty ? accent : px.creamDeep} color={inParty ? '#FFFFFF' : px.ink} disabled={!inParty && rpg.party.length >= PARTY_MAX} />
              </View>
            );
          })}
          {tab === 'HERBARIUM' && <>
            <Text style={s.small}>Green = befriend. Red = battle. Befriended: {ownedIds.size}.</Text>
            {REGION_ORDER.map((rid) => {
              const reg = REGIONS[rid];
              return (
                <View key={rid} style={{ marginTop: 6 }}>
                  <Text style={s.eyebrow}>{reg.title.toUpperCase()} · {reg.natives.filter((n) => ownedIds.has(n)).length}/{reg.natives.length}</Text>
                  <View style={s.herb}>
                    {reg.natives.map((id) => {
                      const sp = speciesOf(id), own = ownedIds.has(id), counts = wildflowerQuest && sp.form === 'wildflower';
                      return (
                        <View key={id} style={[s.herbCell, { borderColor: own ? '#3FD07A' : '#B9B09A' }]}>
                          <PlantSprite species={sp} size={34} silhouette={!own} silhouetteColor="#173024" />
                          <Text style={s.herbName} numberOfLines={1}>{own ? sp.common : '???'}</Text>
                          <Text style={s.herbForm}>{FORM_LABEL[sp.form]}{counts ? ' ★' : ''}</Text>
                        </View>
                      );
                    })}
                  </View>
                  <Text style={s.eyebrow}>BLIGHT (battle only)</Text>
                  <View style={s.herb}>{reg.blight.map((id) => <View key={id} style={[s.herbCell, { borderColor: '#E0533F' }]}><PlantSprite species={speciesOf(id)} size={34} /><Text style={s.herbName} numberOfLines={1}>{speciesOf(id).common}</Text></View>)}</View>
                </View>
              );
            })}
            {wildflowerQuest && <Text style={s.small}>★ counts toward Wildflower count.</Text>}
          </>}
          {tab === 'DUEL' && <>
            <Text style={s.small}>Battle a friend team. Share your code, paste theirs. Once per code for rewards.</Text>
            <Text style={[s.eyebrow, { marginTop: 8 }]}>YOUR CODE</Text>
            <Text selectable style={s.code}>{encodeDuel(rpg)}</Text>
            <Text style={[s.eyebrow, { marginTop: 8 }]}>FRIEND CODE</Text>
            <TextInput value={code} onChangeText={setCode} placeholder="PD1.bluebonnet:12,..." placeholderTextColor="#9A8F78" autoCapitalize="none" autoCorrect={false} style={s.input} />
            {bad && <Text style={[s.small, { color: '#C0392B' }]}>Invalid code.</Text>}
            <View style={{ marginTop: 6 }}><Btn label="DUEL" onPress={() => onDuel(code.trim())} fill={accent} disabled={!code.trim() || bad} /></View>
          </>}
          {tab === 'QUESTS' && <>
            {active.length === 0 && <Text style={s.line}>No active quests.</Text>}
            {active.map((id) => { const q = QUESTS[id]; const obj = q.objectives.find((o) => evalCond(o.when, rpg)); return <View key={id} style={s.quest}><Text style={s.name}>{q.main ? '★ ' : ''}{q.title}</Text><Text style={s.line}>{obj?.text}</Text>{q.progress && <Text style={s.small}>{q.progress(rpg)}</Text>}</View>; })}
            {done.length > 0 && <Text style={[s.eyebrow, { marginTop: 8 }]}>DONE</Text>}
            {done.map((id) => <Text key={id} style={s.small}>✓ {QUESTS[id].title}</Text>)}
          </>}
          {tab === 'BAG' && <>
            <Text style={s.line}>Dew {rpg.dew} · Seed packs {rpg.seeds} · Nectar {rpg.items.nectar ?? 0}</Text>
            {keyItems.length > 0 && <Text style={[s.eyebrow, { marginTop: 8 }]}>KEY ITEMS</Text>}
            {keyItems.map((id) => <Text key={id} style={s.small}>• {itemName(id)}</Text>)}
          </>}
        </ScrollView>
        <Text style={[s.eyebrow, { marginTop: 8 }]}>SAVED SPECIES {rpg.saved.length}/{REGION_ORDER.length}</Text>
        <View style={s.rowC}>{REGION_ORDER.map((id) => { const dn = rpg.restored.includes(id); return <View key={id} style={{ opacity: dn ? 1 : 0.35 }}><PlantSprite species={speciesOf(REGIONS[id].guardian)} size={36} silhouette={!dn} silhouetteColor="#173024" /></View>; })}</View>
        <View style={{ marginTop: 8 }}><Btn label="CLOSE" onPress={onClose} fill={accent} /></View>
      </PixelBox>
    </Scrim>
  );
}

const s = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(14,27,19,0.78)', justifyContent: 'center', padding: 6, zIndex: 10 },
  battle: { ...StyleSheet.absoluteFill, backgroundColor: '#1F3A2B', padding: 6, zIndex: 10 },
  eyebrow: { fontFamily: pixelFontRegular, fontSize: 14, letterSpacing: 1, color: px.inkSoft }, title: { fontFamily: pixelFont, fontSize: 18, color: px.ink },
  line: { fontFamily: pixelFontRegular, fontSize: 14, lineHeight: 18, color: px.ink, marginTop: 4 }, more: { fontFamily: pixelFont, fontSize: 14, color: px.inkSoft, textAlign: 'right', marginTop: 4 },
  small: { fontFamily: pixelFontRegular, fontSize: 14, lineHeight: 15, color: px.inkSoft, marginTop: 2 }, name: { fontFamily: pixelFont, fontSize: 13, color: px.ink },
  btnTight: { fontSize: 13, letterSpacing: 0 },
  btn: { fontFamily: pixelFont, fontSize: 14, letterSpacing: 0.4, textAlign: 'center' }, chip: { paddingHorizontal: 5, paddingVertical: 1, marginRight: 4, alignSelf: 'flex-start' }, chipText: { fontFamily: pixelFont, fontSize: 13, color: '#FFFFFF' },
  row: { flexDirection: 'row', gap: 6, marginTop: 6 }, rowC: { flexDirection: 'row', alignItems: 'center', gap: 8 }, rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, col: { gap: 5, marginTop: 6 },
  eyebrowL: { fontFamily: pixelFontRegular, fontSize: 14, letterSpacing: 1, color: '#9DB8A5' },
  stage: { height: 135, backgroundColor: '#BFE6A0', overflow: 'hidden', borderWidth: 3, borderColor: px.ink }, sky: { position: 'absolute', left: 0, right: 0, top: 0, height: 70, backgroundColor: '#CDEBF2' },
  ground: { position: 'absolute', height: 14, backgroundColor: '#8FCB62' }, abs: { position: 'absolute' },
  dmg: { fontFamily: pixelFont, fontSize: 22, color: '#FFFFFF', textShadowColor: '#14231B', textShadowRadius: 0, textShadowOffset: { width: 2, height: 2 } },
  log: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 4 }, logLine: { fontFamily: pixelFontRegular, fontSize: 15, color: '#E8F3EA', lineHeight: 19 }, menu: { gap: 0 }, moveGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, moveCell: { width: '48.5%' }, chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, marginTop: 1 },
  herb: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginVertical: 3 }, herbCell: { width: 64, alignItems: 'center', borderWidth: 2, paddingVertical: 2, backgroundColor: '#FFF8E6' }, herbName: { fontFamily: pixelFont, fontSize: 12, color: px.ink, marginTop: 1 }, herbForm: { fontFamily: pixelFontRegular, fontSize: 12, color: px.inkSoft },
  code: { fontFamily: pixelFontRegular, fontSize: 13, color: px.ink, backgroundColor: '#FFF8E6', borderWidth: 2, borderColor: px.ink, padding: 4, marginTop: 2 }, input: { fontFamily: pixelFontRegular, fontSize: 13, color: px.ink, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: px.ink, padding: 4, marginTop: 2 },
  quest: { marginBottom: 8 }, title2: { ...StyleSheet.absoluteFill, backgroundColor: '#0E1B13', alignItems: 'center', justifyContent: 'center', zIndex: 20, padding: 16 },
  cardTitle: { fontFamily: pixelFont, fontSize: 30, color: '#F5D58A', textAlign: 'center', letterSpacing: 2 }, cardSub: { fontFamily: pixelFontRegular, fontSize: 13, color: '#9DB8A5', letterSpacing: 2, marginBottom: 10 },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 3 },
});
