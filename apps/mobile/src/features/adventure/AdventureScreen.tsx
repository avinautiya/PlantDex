import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PixelBox } from '../../components/PixelBox';
import { PixelChip } from '../../components/PixelChip';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { PlantSprite } from '../dex/PlantSprite';
import { SPECIES } from '../dex/species';
import { useGame } from '../game/GameProvider';
import { EXPEDITIONS, NODE_BY_ID } from './data';
import { ENERGY_CAP, MAX_STARS, buildQuestions, msToNextEnergy, totalStars, unlocked, type Finish } from './engine';
import type { AdvNode, NodeKind, Question } from './types';

const KIND: Record<NodeKind, string> = { encounter: 'FIND', survey: 'SURVEY', trap: 'TRAP', boss: 'BOSS' };
const bySp = (id: string) => SPECIES.find((s) => s.id === id)!;
const mins = (ms: number) => `${Math.max(1, Math.ceil(ms / 60_000))}m`;

type Run = { node: AdvNode; qs: Question[]; i: number; mistakes: number; picked: string | null; attempt: number };
type Done = { node: AdvNode; fin: Finish; nextId: string | null };

function Btn({ label, onPress, fill, color = '#FFFFFF', flex }: { label: string; onPress: () => void; fill: string; color?: string; flex?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={flex ? { flex: 1 } : undefined}>
    <PixelBox t={2} depth={1} padding={6} fill={fill}><Text style={[styles.btn, { color }]}>{label}</Text></PixelBox>
  </Pressable>;
}

function Stars({ n, size = 9 }: { n: number; size?: number }) {
  return <View style={styles.starRow}>{[1, 2, 3].map((i) => <View key={i} style={{ width: size, height: size, backgroundColor: i <= n ? px.gold : '#5B5670' }} />)}</View>;
}

export function AdventureScreen({ accent }: { accent: string }) {
  const { adv, advStart, advFinish, now } = useGame();
  const [expId, setExpId] = useState(EXPEDITIONS[0].id);
  const [run, setRun] = useState<Run | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [msg, setMsg] = useState('');
  const exp = EXPEDITIONS.find((e) => e.id === expId) ?? EXPEDITIONS[0];
  const plays = (id: string) => adv.log.filter((x) => x.nodeId === id).length;

  const begin = (node: AdvNode) => {
    if (!advStart(node.id)) { setMsg(`No energy. Next in ${mins(msToNextEnergy(adv, now))}. Log a plant outside for +3.`); return; }
    setMsg(''); setDone(null);
    setRun({ node, qs: buildQuestions(node, SPECIES, plays(node.id)), i: 0, mistakes: 0, picked: null, attempt: plays(node.id) });
  };

  const answer = (choiceId: string) => {
    if (!run || run.picked) return;
    const q = run.qs[run.i];
    setRun({ ...run, picked: choiceId, mistakes: run.mistakes + (choiceId === q.answerId ? 0 : 1) });
  };
  const next = () => {
    if (!run) return;
    const failed = run.mistakes > run.node.maxMistakes;
    const last = run.i === run.qs.length - 1;
    if (failed || last) {
      const fin = advFinish(run.node.id, run.mistakes);
      const nodes = EXPEDITIONS.find((e) => e.nodes.some((n) => n.id === run.node.id))!.nodes;
      const idx = nodes.findIndex((n) => n.id === run.node.id);
      setDone({ node: run.node, fin, nextId: fin.stars > 0 ? nodes[idx + 1]?.id ?? null : null });
      setRun(null);
    } else setRun({ ...run, i: run.i + 1, picked: null });
  };

  const q = run?.qs[run.i];
  const sp = q ? bySp(q.speciesId) : null;
  const toNext = msToNextEnergy(adv, now);

  return <View style={styles.root}>
    <PixelBox padding={6} style={styles.gap}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>ADVENTURE</Text>
          <Text style={styles.title}>{totalStars(adv)}/{MAX_STARS} stars</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <View style={styles.pips}>{Array.from({ length: Math.max(ENERGY_CAP, adv.energy) }, (_, i) => <View key={i} style={[styles.pip, { backgroundColor: i < adv.energy ? px.gold : '#5B5670' }]} />)}</View>
          <Text style={styles.small}>ENERGY {adv.energy}{adv.energy < ENERGY_CAP ? ` · +1 in ${mins(toNext)}` : ''}</Text>
        </View>
      </View>
    </PixelBox>

    <View style={styles.chips}>{EXPEDITIONS.map((e) => <PixelChip key={e.id} small accent={accent} label={e.title.split(' ')[0].toUpperCase()} on={e.id === expId} onPress={() => setExpId(e.id)} />)}</View>
    {msg ? <Text style={styles.warn}>{msg}</Text> : null}

    <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
      <PixelBox padding={6} fill={exp.color} style={styles.gap}><Text style={styles.expTitle}>{exp.title}</Text><Text style={styles.expTag}>{exp.tag}</Text></PixelBox>
      {exp.nodes.map((n, i) => {
        const open = unlocked(adv, n.id), stars = adv.stars[n.id] ?? 0;
        const right = i % 2 === 1;
        return <View key={n.id}>
          {i > 0 && <View style={[styles.link, right ? { alignSelf: 'flex-end', marginRight: 60 } : { marginLeft: 60 }]} />}
          <View style={[styles.nodeRow, right && { justifyContent: 'flex-end' }]}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${KIND[n.kind]} ${n.title}`} onPress={() => (open ? begin(n) : setMsg('Clear the stop before it first.'))} style={{ width: '78%' }}>
              <PixelBox t={2} depth={open ? 1 : 0} padding={6} fill={open ? (n.kind === 'boss' ? '#F2D58A' : px.cream) : '#2C4A39'} border={open ? px.ink : '#0F1D15'}>
                <View style={styles.nodeTop}><Text style={[styles.kind, !open && { color: '#7FA08A' }]}>{KIND[n.kind]}</Text><Stars n={stars} /></View>
                <Text style={[styles.nodeTitle, !open && { color: '#7FA08A' }]}>{open ? n.title : 'Locked'}</Text>
              </PixelBox>
            </Pressable>
          </View>
        </View>;
      })}
    </ScrollView>

    {run && q && sp && <View style={styles.scrim}>
      <PixelBox padding={8}>
        <View style={styles.head}>
          <Text style={styles.eyebrow}>{run.node.title.toUpperCase()} · {run.i + 1}/{run.qs.length}</Text>
          <View style={styles.pips}>{Array.from({ length: run.node.maxMistakes + 1 }, (_, i) => <View key={i} style={[styles.pip, { backgroundColor: i < run.node.maxMistakes + 1 - run.mistakes ? px.coral : '#5B5670' }]} />)}</View>
        </View>
        <View style={styles.qHead}>
          <PixelBox t={2} depth={0} padding={4} fill={q.silhouette ? '#2C4A39' : '#E8F0C8'}><PlantSprite species={sp} size={68} silhouette={q.silhouette} silhouetteColor="#173024" /></PixelBox>
          <View style={{ flex: 1 }}><Text style={styles.prompt}>{q.prompt}</Text><Text style={styles.clue}>{q.clue}</Text></View>
        </View>
        <View style={styles.choices}>{q.choices.map((c) => {
          const picked = run.picked === c.id, right = run.picked && c.id === q.answerId;
          return <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={c.label} onPress={() => answer(c.id)} style={q.choices.length > 2 ? styles.half : { flex: 1 }}>
            <PixelBox t={2} depth={run.picked ? 0 : 1} padding={6} fill={right ? '#9FDB8A' : picked ? '#F0A58F' : px.creamDeep}><Text style={styles.choice}>{c.label}</Text></PixelBox>
          </Pressable>;
        })}</View>
        {run.picked && <View>
          <Text style={[styles.explain, { color: run.picked === q.answerId ? '#2E7A3F' : '#B0392A' }]}>{run.picked === q.answerId ? 'Correct.' : 'Not quite.'} {q.explain}</Text>
          <View style={{ marginTop: 6 }}><Btn label={run.mistakes > run.node.maxMistakes || run.i === run.qs.length - 1 ? 'FINISH' : 'NEXT'} onPress={next} fill={accent} /></View>
        </View>}
      </PixelBox>
    </View>}

    {done && <View style={styles.scrim}>
      <PixelBox padding={10}>
        <View style={[styles.banner, { backgroundColor: done.fin.stars ? px.gold : px.coral }]}><Text style={[styles.bannerText, !done.fin.stars && { color: '#FFFFFF' }]}>{done.fin.stars ? 'STOP CLEARED' : 'TRY AGAIN'}</Text></View>
        <View style={{ alignItems: 'center', marginVertical: 8 }}><Stars n={done.fin.stars} size={18} /></View>
        {done.fin.stars > 0 && <Text style={styles.result}>+{done.fin.points} PTS</Text>}
        {done.fin.newSketched.length > 0 && <Text style={styles.small}>SKETCHED: {done.fin.newSketched.map((id) => bySp(id).common).join(', ')}. Log them outside to finish the entries.</Text>}
        <View style={styles.row}>
          {done.nextId && <Btn flex label="NEXT STOP" fill={accent} onPress={() => { const n = NODE_BY_ID[done.nextId as string]; setDone(null); begin(n); }} />}
          {!done.fin.stars && <Btn flex label="RETRY (1 ENERGY)" fill={accent} onPress={() => begin(done.node)} />}
          <Btn flex label="CLOSE" fill={px.creamDeep} color={px.ink} onPress={() => setDone(null)} />
        </View>
      </PixelBox>
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: 8 }, gap: { marginBottom: 6 }, head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  eyebrow: { fontFamily: pixelFontRegular, fontSize: 10, letterSpacing: 1, color: px.inkSoft }, title: { fontFamily: pixelFont, fontSize: 20, color: px.ink },
  small: { fontFamily: pixelFontRegular, fontSize: 11, lineHeight: 15, color: px.inkSoft, marginTop: 3 }, warn: { fontFamily: pixelFont, fontSize: 11, color: '#F2D58A', marginBottom: 6 },
  pips: { flexDirection: 'row', gap: 3 }, pip: { width: 10, height: 10 }, chips: { flexDirection: 'row', gap: 4, marginBottom: 6 },
  expTitle: { fontFamily: pixelFont, fontSize: 17, color: px.ink }, expTag: { fontFamily: pixelFontRegular, fontSize: 10, letterSpacing: 1, color: px.ink },
  nodeRow: { flexDirection: 'row' }, link: { width: 4, height: 14, backgroundColor: '#7FA08A', marginVertical: 1 },
  nodeTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, kind: { fontFamily: pixelFont, fontSize: 10, letterSpacing: 1, color: px.inkSoft }, nodeTitle: { fontFamily: pixelFont, fontSize: 14, color: px.ink, marginTop: 2 },
  starRow: { flexDirection: 'row', gap: 3 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(14,27,19,0.78)', justifyContent: 'center', padding: 4 },
  qHead: { flexDirection: 'row', gap: 8, marginTop: 8, alignItems: 'center' }, prompt: { fontFamily: pixelFont, fontSize: 15, color: px.ink }, clue: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 17, color: px.ink, marginTop: 3 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }, half: { width: '48.5%' }, choice: { fontFamily: pixelFont, fontSize: 12, color: px.ink, textAlign: 'center' },
  explain: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 17, marginTop: 8 }, btn: { fontFamily: pixelFont, fontSize: 11, letterSpacing: 0.6, textAlign: 'center' },
  banner: { paddingVertical: 3, alignItems: 'center' }, bannerText: { fontFamily: pixelFont, fontSize: 13, letterSpacing: 1, color: px.ink }, result: { fontFamily: pixelFont, fontSize: 22, color: px.ink, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 6, marginTop: 10 },
});
