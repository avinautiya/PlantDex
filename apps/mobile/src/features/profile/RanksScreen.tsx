import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PixelBox } from '../../components/PixelBox';
import { PixelBar } from '../../components/PixelBar';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { useGame } from '../game/GameProvider';
import { ME, cellView } from '../game/territory';

const ago = (ms: number) => { const m = Math.floor(ms / 60_000); return m < 1 ? 'NOW' : m < 60 ? `${m}M` : `${Math.floor(m / 60)}H`; };

export function RanksScreen({ accent }: { accent: string }) {
  const { leaderboard, territory, myScore, feed, now, held, community } = useGame();
  const rank = leaderboard.findIndex((r) => r.isMe);
  const ahead = rank > 0 ? leaderboard[rank - 1] : null;
  const contested = Object.values(territory).filter((inf) => cellView(inf).state === 'contested').length;
  const lost = Object.values(territory).filter((inf) => { const v = cellView(inf); return v.mine > 0 && v.holder && v.holder !== ME && v.state !== 'contested'; }).length;
  return <View style={styles.root}>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
      <PixelBox padding={6} style={styles.gap}>
        <Text style={styles.eyebrow}>COMMUNITY GOAL · PLANO BIOBLITZ (SIMULATED TOTAL)</Text>
        <Text style={styles.big2}>{community.total} / {community.goal} observations</Text>
        <View style={{ marginTop: 6 }}><PixelBar value={Math.min(1, community.total / community.goal)} color={accent} segments={20} /></View>
        <Text style={styles.line}>Every verified observation adds to a shared biodiversity record for the neighbourhood.</Text>
      </PixelBox>
      <PixelBox padding={6} style={styles.gap}>
        <Text style={styles.eyebrow}>RANKS · LAST 7 DAYS</Text>
        <View style={styles.sumRow}>
          <View><Text style={styles.big}>#{rank + 1}</Text><Text style={styles.eyebrow}>OF {leaderboard.length}</Text></View>
          <View><Text style={styles.big}>{myScore}</Text><Text style={styles.eyebrow}>POINTS</Text></View>
          <View><Text style={styles.big}>{held[ME] ?? 0}</Text><Text style={styles.eyebrow}>CELLS HELD</Text></View>
        </View>
        <Text style={styles.line}>{ahead ? `${ahead.score - myScore + 1} points to pass ${ahead.name}.` : 'You lead the board. Defend your cells.'}</Text>
        <Text style={styles.line}>{contested} contested · {lost} lost to rivals</Text>
      </PixelBox>

      <PixelBox padding={6} style={styles.gap}>
        <Text style={styles.eyebrow}>LEADERBOARD</Text>
        {leaderboard.map((r, i) => <View key={r.id} style={[styles.row, r.isMe && { backgroundColor: accent }]}>
          <Text style={[styles.rank, r.isMe && styles.me]}>{i + 1}</Text>
          <Text style={[styles.name, r.isMe && styles.me]} numberOfLines={1}>{r.name}</Text>
          <Text style={[styles.cells, r.isMe && styles.me]}>{r.cells} CELLS</Text>
          <Text style={[styles.score, r.isMe && styles.me]}>{r.score}</Text>
        </View>)}
        <Text style={styles.note}>Rivals are simulated until online play exists.</Text>
      </PixelBox>

      <PixelBox padding={6} style={styles.gap}>
        <Text style={styles.eyebrow}>HOW TERRITORY WORKS</Text>
        <Text style={styles.line}>Every plant you log adds influence to the cell you are in. 30 influence claims a cell. If a rival is within 15 of you the cell is contested. Whoever logs more takes it.</Text>
      </PixelBox>

      <PixelBox padding={6}>
        <Text style={styles.eyebrow}>ACTIVITY</Text>
        {feed.length === 0 && <Text style={styles.line}>Log a plant to start your history.</Text>}
        {feed.slice(0, 8).map((f) => <View key={f.id} style={styles.feedRow}>
          <Text style={styles.ago}>{ago(now - f.at)}</Text>
          <Text style={styles.feedText}>{f.text}{f.simulated ? '  (SIM)' : ''}</Text>
        </View>)}
      </PixelBox>
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: 8 }, gap: { marginBottom: 6 },
  eyebrow: { fontFamily: pixelFontRegular, fontSize: 10, letterSpacing: 1, color: px.inkSoft },
  sumRow: { flexDirection: 'row', justifyContent: 'space-around', marginVertical: 6 }, big: { fontFamily: pixelFont, fontSize: 26, color: px.ink, textAlign: 'center' },
  big2: { fontFamily: pixelFont, fontSize: 17, color: px.ink, marginTop: 2 },
  line: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 17, color: px.ink, marginTop: 3 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, paddingHorizontal: 4, marginTop: 2, gap: 6 },
  rank: { fontFamily: pixelFont, fontSize: 13, width: 18, color: px.inkSoft }, name: { fontFamily: pixelFont, fontSize: 14, color: px.ink, flex: 1 },
  cells: { fontFamily: pixelFontRegular, fontSize: 10, color: px.inkSoft }, score: { fontFamily: pixelFont, fontSize: 14, color: px.ink, minWidth: 40, textAlign: 'right' }, me: { color: '#FFFFFF' },
  note: { fontFamily: pixelFontRegular, fontSize: 10, color: px.inkSoft, marginTop: 6 },
  feedRow: { flexDirection: 'row', gap: 8, marginTop: 4 }, ago: { fontFamily: pixelFont, fontSize: 10, color: px.inkSoft, width: 30 }, feedText: { fontFamily: pixelFontRegular, fontSize: 12, lineHeight: 15, color: px.ink, flex: 1 },
});
