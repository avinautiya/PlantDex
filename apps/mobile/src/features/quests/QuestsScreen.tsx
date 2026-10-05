import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PixelBar } from '../../components/PixelBar';
import { PixelBox } from '../../components/PixelBox';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { useGame, type QuestView } from '../game/GameProvider';
import { cellTag } from '../game/messages';
import { SPECIES } from '../dex/species';
import { generateDaily } from './generate';

const SCOPE_LABEL = { event: 'LIVE EVENTS', daily: 'DAILY', weekly: 'WEEKLY' } as const;
const left = (ms: number) => { const m = Math.max(0, Math.floor(ms / 60_000)); const d = Math.floor(m / 1440); const h = Math.floor((m % 1440) / 60); return d > 0 ? `${d}D ${h}H` : `${h}H ${m % 60}M`; };

function QuestCard({ q, accent, now, onClaim, onShow }: { q: QuestView; accent: string; now: number; onClaim: () => void; onShow: () => void }) {
  const status = q.claimed ? 'CLAIMED' : q.done ? 'COMPLETE' : 'IN PROGRESS';
  return <PixelBox t={2} depth={1} padding={6} fill={q.claimed ? '#E3E8CF' : px.cream} style={styles.card}>
    <View style={styles.top}>
      <Text style={styles.qTitle}>{q.title}</Text>
      <Text style={[styles.reward, { color: accent }]}>+{q.reward}</Text>
    </View>
    <Text style={styles.desc}>{q.desc}</Text>
    {q.hint && <Text style={styles.clue}>{q.hint}</Text>}
    <View style={styles.barRow}>
      <View style={{ flex: 1 }}><PixelBar value={q.goal ? q.value / q.goal : 0} color={q.claimed ? '#7FA08A' : accent} segments={Math.min(Math.max(q.goal, 4), 12)} /></View>
      <Text style={styles.count}>{q.value}/{q.goal}</Text>
    </View>
    <View style={styles.foot}>
      <Text style={styles.meta}>{status} · {left(q.endsAt - now)}</Text>
      <View style={styles.actions}>
        {q.targetCell && !q.done && <Pressable accessibilityRole="button" accessibilityLabel="Show on map" onPress={onShow}><PixelBox t={2} depth={1} padding={3} fill={px.creamDeep}><Text style={[styles.btn, { color: px.ink }]}>MAP {cellTag(q.targetCell)}</Text></PixelBox></Pressable>}
        {q.done && !q.claimed && <Pressable accessibilityRole="button" accessibilityLabel={`Claim ${q.title}`} onPress={onClaim}><PixelBox t={2} depth={1} padding={3} fill={accent}><Text style={styles.btn}>CLAIM</Text></PixelBox></Pressable>}
      </View>
    </View>
  </PixelBox>;
}

export function QuestsScreen({ accent, onShowMap }: { accent: string; onShowMap: () => void }) {
  const { quests, claimQuest, selectCell, feedStatus, eventCount, now } = useGame();
  const dailyEnd = generateDaily(new Date(now), SPECIES)[0].endsAt;
  const done = quests.filter((q) => q.claimed).length;
  const ready = quests.filter((q) => q.done && !q.claimed);
  const feedLine = feedStatus === 'ok' ? `${eventCount} LIVE EVENT${eventCount === 1 ? '' : 'S'}` : feedStatus === 'loading' ? 'LOADING...' : feedStatus === 'error' ? 'OFFLINE' : 'AUTO QUESTS';
  return <View style={styles.root}>
    <PixelBox padding={6} style={styles.gap}>
      <Text style={styles.title}>{done}/{quests.length} claimed</Text>
      <Text style={styles.eyebrow}>RESET {left(dailyEnd - now)} · {feedLine}</Text>
    </PixelBox>
    <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
      {ready.length > 0 && <View>
        <Text style={styles.section}>READY TO CLAIM</Text>
        {ready.map((q) => <QuestCard key={q.id} q={q} accent={accent} now={now} onClaim={() => claimQuest(q.id)} onShow={() => { if (q.targetCell) selectCell(q.targetCell); onShowMap(); }} />)}
      </View>}
      {(['event', 'daily', 'weekly'] as const).map((scope) => {
        const list = quests.filter((q) => q.scope === scope && !(q.done && !q.claimed));
        if (!list.length) return null;
        return <View key={scope}>
          <Text style={styles.section}>{SCOPE_LABEL[scope]}</Text>
          {list.map((q) => <QuestCard key={q.id} q={q} accent={accent} now={now} onClaim={() => claimQuest(q.id)} onShow={() => { if (q.targetCell) selectCell(q.targetCell); onShowMap(); }} />)}
        </View>;
      })}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: 8 }, gap: { marginBottom: 6 }, card: { marginBottom: 6 },
  eyebrow: { fontFamily: pixelFontRegular, fontSize: 12, letterSpacing: 1, color: px.inkSoft, marginTop: 2 }, title: { fontFamily: pixelFont, fontSize: 20, color: px.ink },
  section: { fontFamily: pixelFont, fontSize: 12, letterSpacing: 1.2, color: '#B7D7BE', marginVertical: 6 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }, qTitle: { fontFamily: pixelFont, fontSize: 15, color: px.ink, flex: 1 }, reward: { fontFamily: pixelFont, fontSize: 15 },
  desc: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 17, color: px.ink, marginTop: 2 }, clue: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 16, color: '#8A5A12', marginTop: 3 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }, count: { fontFamily: pixelFont, fontSize: 13, color: px.ink, minWidth: 30, textAlign: 'right' },
  foot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 5 }, meta: { fontFamily: pixelFontRegular, fontSize: 12, letterSpacing: 0.5, color: px.inkSoft, flex: 1 },
  actions: { flexDirection: 'row', gap: 4 }, btn: { fontFamily: pixelFont, fontSize: 12, letterSpacing: 0.6, color: '#FFFFFF', paddingHorizontal: 4 },
});
