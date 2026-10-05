import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PixelBar } from '../../components/PixelBar';
import { PixelBox } from '../../components/PixelBox';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { PlantSprite } from '../dex/PlantSprite';
import { KIT_LABEL, habitatClue, type Kit } from './befriend';
import type { Act, Battle } from './battle';
import { REGIONS, REGION_ORDER } from './encounter';
import { ITEMS, itemName } from './items';
import { QUESTS } from './quests';
import { evalCond } from './script';
import { PARTY_MAX, STARTERS, itemCount, type Reward } from './state';
import { maxHpOf, movesOf, speciesOf, typeOf } from './stats';
import type { Companion, RpgState, Type } from './types';

export const TYPE_COLOR: Record<Type, string> = { ROOT: '#8C6A3F', LEAF: '#4FA85A', BLOOM: '#D9709A' };
const hpColor = (r: number) => (r > 0.5 ? '#6BC46A' : r > 0.25 ? '#EBB838' : '#E8684A');

export function Btn({ label, onPress, fill, color = '#FFFFFF', flex, disabled }: { label: string; onPress: () => void; fill: string; color?: string; flex?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={disabled ? undefined : onPress} style={[flex && { flex: 1 }, disabled && { opacity: 0.4 }]}>
      <PixelBox t={2} depth={disabled ? 0 : 1} padding={6} fill={fill}><Text style={[s.btn, { color }]}>{label}</Text></PixelBox>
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
        <Text style={s.more}>{last ? 'OK' : 'NEXT'} ▶</Text>
      </PixelBox>
    </Pressable>
  );
}

export function StarterView({ accent, onPick }: { accent: string; onPick: (id: string) => void }) {
  return (
    <View style={s.scrim}>
      <PixelBox padding={8}>
        <Text style={s.title}>Pick your first companion</Text>
        <View style={s.row}>{STARTERS.map((id) => {
          const sp = speciesOf(id);
          return (
            <Pressable key={id} accessibilityRole="button" accessibilityLabel={`Choose ${sp.common}`} onPress={() => onPick(id)} style={{ flex: 1 }}>
              <PixelBox t={2} depth={1} padding={4} fill={px.creamDeep}>
                <View style={{ alignItems: 'center' }}><PlantSprite species={sp} size={64} /><Text style={s.name}>{sp.common}</Text><TypeChip t={typeOf(id)} /></View>
              </PixelBox>
            </Pressable>
          );
        })}</View>
        <Text style={[s.small, { color: accent }]}>ROOT beats LEAF. LEAF beats BLOOM. BLOOM beats ROOT.</Text>
      </PixelBox>
    </View>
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
    <View style={s.scrim}>
      <PixelBox padding={8}>
        <View style={s.rowBetween}><Text style={s.title}>Dewey&apos;s stall</Text><Text style={s.small}>DEW {dew}</Text></View>
        <View style={s.col}>{stock.map((it) => <Btn key={it.item} label={`${itemName(it.item)} · ${it.price} dew`} onPress={() => onBuy(it.item, it.price)} fill={dew >= it.price ? accent : px.creamDeep} color={dew >= it.price ? '#FFFFFF' : px.ink} disabled={dew < it.price} />)}</View>
        <Text style={s.small}>Seed pack heals half. Nectar heals fully.</Text>
        <View style={{ marginTop: 6 }}><Btn label="CLOSE" onPress={onClose} fill={px.creamDeep} color={px.ink} /></View>
      </PixelBox>
    </View>
  );
}

export type BefriendState = { speciesId: string; level: number; options: Kit[]; result?: { ok: boolean; text: string } };
export function BefriendView({ st, accent, onChoose, onClose }: { st: BefriendState; accent: string; onChoose: (k: Kit) => void; onClose: () => void }) {
  const sp = speciesOf(st.speciesId);
  return (
    <View style={s.scrim}>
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
    </View>
  );
}

function FighterCard({ name, level, hp, max, type, sprite, tag, small }: { name: string; level: number; hp: number; max: number; type: Type; sprite: string; tag?: string; small?: boolean }) {
  return (
    <PixelBox t={2} depth={1} padding={5} fill={px.cream}>
      <View style={s.rowC}>
        <PixelBox t={2} depth={0} padding={2} fill="#E8F0C8"><PlantSprite species={speciesOf(sprite)} size={small ? 44 : 60} /></PixelBox>
        <View style={{ flex: 1 }}>
          <View style={s.rowBetween}><Text style={s.name}>{name}</Text><Text style={s.small}>LV {level}</Text></View>
          <View style={s.rowC}><TypeChip t={type} />{tag ? <View style={[s.chip, { backgroundColor: px.coral }]}><Text style={s.chipText}>{tag}</Text></View> : null}</View>
          <View style={{ marginTop: 3 }}><PixelBar value={hp / max} color={hpColor(hp / max)} segments={12} /></View>
          <Text style={s.small}>{hp}/{max}</Text>
        </View>
      </View>
    </PixelBox>
  );
}

export type BattleUi = { b: Battle; switching: boolean; reward?: Reward; region: string; canRun: boolean };

/** Sprites facing off on a pixel meadow. */
function Stage({ foeSprite, allySprite, boss }: { foeSprite: string; allySprite: string; boss: boolean }) {
  return (
    <View style={s.stage}>
      <View style={s.sky} />
      <View style={[s.ground, { top: 56, right: 18, width: 120 }]} /><View style={[s.ground, { bottom: 10, left: 18, width: 140 }]} />
      <View style={[s.abs, { top: boss ? -4 : 6, right: boss ? 14 : 32 }]}><PlantSprite species={speciesOf(foeSprite)} size={boss ? 112 : 88} /></View>
      <View style={[s.abs, { bottom: 18, left: 34 }]}><PlantSprite species={speciesOf(allySprite)} size={96} /></View>
    </View>
  );
}

export function BattleView({ ui, accent, onAct, onSwitchOpen, onRun, onEnd }: { ui: BattleUi; accent: string; onAct: (a: Act) => void; onSwitchOpen: (open: boolean) => void; onRun: () => void; onEnd: () => void }) {
  const { b } = ui;
  const me = b.allies[b.active], foe = b.foes[b.foe];
  const [m1, m2] = movesOf(me.speciesId);
  const over = b.phase !== 'choose';
  return (
    <View style={s.battle}>
      <Text style={s.eyebrowL}>{ui.region.toUpperCase()}{b.friendly ? ' · FRIENDLY SPAR' : b.boss ? ' · BLIGHT LORD' : ' · BLIGHT'}</Text>
      <FighterCard name={foe.name} level={foe.level} hp={foe.hp} max={foe.maxHp} type={foe.type} sprite={foe.speciesId} tag={b.boss ? 'BOSS' : b.friendly ? undefined : 'BLIGHT'} small />
      <Stage foeSprite={foe.speciesId} allySprite={me.speciesId} boss={b.boss} />
      <View style={s.log}>{b.log.slice(-2).map((l, i) => <Text key={i} style={s.logLine}>{l}</Text>)}</View>
      <FighterCard name={me.name} level={me.level} hp={me.hp} max={me.maxHp} type={me.type} sprite={me.speciesId} small />
      <View style={{ flex: 1 }} />
      {over ? (
        <PixelBox padding={8} fill={px.cream}>
          <Text style={s.title}>{b.phase === 'won' ? (b.friendly ? 'Good spar!' : 'Cleared!') : b.friendly ? 'Close match!' : 'You blacked out...'}</Text>
          {b.phase === 'won' && ui.reward && <>
            <Text style={s.line}>+{ui.reward.xp} XP shared · +{ui.reward.dew} dew{ui.reward.gains.some((g) => g.levels) ? ' · LEVEL UP!' : ''}</Text>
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
          <View style={s.row}><Btn flex label={m1.name.toUpperCase()} onPress={() => onAct({ k: 'move', i: 0 })} fill={TYPE_COLOR[m1.type]} /><Btn flex label={m2.name.toUpperCase()} onPress={() => onAct({ k: 'move', i: 1 })} fill={TYPE_COLOR[m2.type]} /></View>
          <View style={s.row}><Btn flex label={`MEND ${me.mends}`} onPress={() => onAct({ k: 'mend' })} fill={accent} disabled={me.mends <= 0} /><Btn flex label="GUARD" onPress={() => onAct({ k: 'guard' })} fill={accent} /></View>
 <View style={s.row}><Btn flex label={`SEED ${b.seeds}`} onPress={() => onAct({ k: 'seed' })} fill={px.creamDeep} color={px.ink} disabled={b.seeds <= 0 || me.hp >= me.maxHp} /><Btn flex label={`NECTAR ${b.nectar}`} onPress={() => onAct({ k: 'nectar' })} fill={px.creamDeep} color={px.ink} disabled={b.nectar <= 0 || me.hp >= me.maxHp} /></View>
          <View style={s.row}><Btn flex label="SWITCH" onPress={() => onSwitchOpen(true)} fill={px.creamDeep} color={px.ink} disabled={b.allies.filter((a) => a.hp > 0).length < 2} />{ui.canRun && <Btn flex label="RUN" onPress={onRun} fill={px.creamDeep} color={px.ink} />}</View>
        </View>
      )}
    </View>
  );
}

type MenuTab = 'TEAM' | 'QUESTS' | 'BAG';
export function MenuView({ rpg, accent, tab, onTab, onToggle, onClose }: { rpg: RpgState; accent: string; tab: MenuTab; onTab: (t: MenuTab) => void; onToggle: (uid: string) => void; onClose: () => void }) {
  const active = Object.keys(QUESTS).filter((id) => rpg.quests[id] === 'active');
  const done = Object.keys(QUESTS).filter((id) => rpg.quests[id] === 'done');
  const keyItems = Object.keys(ITEMS).filter((id) => ITEMS[id].key && itemCount(rpg, id) > 0);
  return (
    <View style={s.scrim}>
      <PixelBox padding={8}>
        <View style={s.row}>{(['TEAM', 'QUESTS', 'BAG'] as MenuTab[]).map((t) => <Btn key={t} flex label={t} onPress={() => onTab(t)} fill={t === tab ? accent : px.creamDeep} color={t === tab ? '#FFFFFF' : px.ink} />)}</View>
        <ScrollView style={{ maxHeight: 360, marginTop: 6 }} showsVerticalScrollIndicator={false}>
          {tab === 'TEAM' && rpg.roster.map((c: Companion) => {
            const inParty = rpg.party.includes(c.uid), max = maxHpOf(c.speciesId, c.level);
            return (
              <View key={c.uid} style={s.memberRow}>
                <PlantSprite species={speciesOf(c.speciesId)} size={40} />
                <View style={{ flex: 1 }}><Text style={s.name}>{speciesOf(c.speciesId).common}</Text><Text style={s.small}>LV {c.level} · {typeOf(c.speciesId)} · {c.hp}/{max}</Text></View>
                <Btn label={inParty ? 'IN TEAM' : 'ADD'} onPress={() => onToggle(c.uid)} fill={inParty ? accent : px.creamDeep} color={inParty ? '#FFFFFF' : px.ink} disabled={!inParty && rpg.party.length >= PARTY_MAX} />
              </View>
            );
          })}
          {tab === 'QUESTS' && <>
            {active.length === 0 && <Text style={s.line}>No active quests.</Text>}
            {active.map((id) => { const q = QUESTS[id]; const obj = q.objectives.find((o) => evalCond(o.when, rpg)); return <View key={id} style={s.quest}><Text style={s.name}>{q.main ? '★ ' : ''}{q.title}</Text><Text style={s.line}>{obj?.text}</Text></View>; })}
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
    </View>
  );
}

const s = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(14,27,19,0.78)', justifyContent: 'center', padding: 6, zIndex: 10 },
  battle: { ...StyleSheet.absoluteFill, backgroundColor: '#1F3A2B', padding: 6, gap: 6, zIndex: 10 },
  eyebrow: { fontFamily: pixelFontRegular, fontSize: 10, letterSpacing: 1, color: px.inkSoft }, title: { fontFamily: pixelFont, fontSize: 18, color: px.ink },
  line: { fontFamily: pixelFontRegular, fontSize: 14, lineHeight: 18, color: px.ink, marginTop: 4 }, more: { fontFamily: pixelFont, fontSize: 10, color: px.inkSoft, textAlign: 'right', marginTop: 4 },
  small: { fontFamily: pixelFontRegular, fontSize: 11, lineHeight: 15, color: px.inkSoft, marginTop: 2 }, name: { fontFamily: pixelFont, fontSize: 13, color: px.ink },
  btn: { fontFamily: pixelFont, fontSize: 11, letterSpacing: 0.4, textAlign: 'center' }, chip: { paddingHorizontal: 5, paddingVertical: 1, marginRight: 4, alignSelf: 'flex-start' }, chipText: { fontFamily: pixelFont, fontSize: 9, color: '#FFFFFF' },
  row: { flexDirection: 'row', gap: 6, marginTop: 6 }, rowC: { flexDirection: 'row', alignItems: 'center', gap: 8 }, rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, col: { gap: 5, marginTop: 6 },
  eyebrowL: { fontFamily: pixelFontRegular, fontSize: 10, letterSpacing: 1, color: '#9DB8A5' },
  stage: { height: 190, backgroundColor: '#BFE6A0', overflow: 'hidden', borderWidth: 3, borderColor: px.ink }, sky: { position: 'absolute', left: 0, right: 0, top: 0, height: 70, backgroundColor: '#CDEBF2' },
  ground: { position: 'absolute', height: 14, backgroundColor: '#8FCB62' }, abs: { position: 'absolute' },
  log: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 4 }, logLine: { fontFamily: pixelFontRegular, fontSize: 13, color: '#E8F3EA', lineHeight: 17 }, menu: { gap: 0 },
  quest: { marginBottom: 8 }, title2: { ...StyleSheet.absoluteFill, backgroundColor: '#0E1B13', alignItems: 'center', justifyContent: 'center', zIndex: 20, padding: 16 },
  cardTitle: { fontFamily: pixelFont, fontSize: 30, color: '#F5D58A', textAlign: 'center', letterSpacing: 2 }, cardSub: { fontFamily: pixelFontRegular, fontSize: 12, color: '#9DB8A5', letterSpacing: 2, marginBottom: 10 },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 3 },
});
