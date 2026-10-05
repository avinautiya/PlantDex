import { useMemo, useState } from 'react';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PixelBar } from '../../components/PixelBar';
import { PixelBox } from '../../components/PixelBox';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { useGame, type LogOutcome, type LogResult } from '../game/GameProvider';
import { cellTag } from '../game/messages';
import { FORM_LABEL } from './fieldGuide';
import { PlantSprite } from './PlantSprite';
import { RARITY_LABEL, SPECIES, STATUS_LABEL, type Species, type Status } from './species';

const STATUS_COLOR: Record<Status, string> = { native: '#3F9A5A', introduced: '#C99421', invasive: '#D9553A' };
const FILTERS = ['ALL', 'TO FIND', 'LOGGED', 'IN SEASON', 'NATIVE', 'INVASIVE'] as const;
type Filter = (typeof FILTERS)[number];
const MONTHS = 'JFMAMJJASOND';
const pad = (n: number) => String(n).padStart(3, '0');
/** Plants that are always recognisable (evergreens) should not shout "in season" every day. */
const inSeason = (s: Species, month: number) => s.season.includes(month) && s.season.length < 12;

function Button({ label, onPress, fill, color = '#FFFFFF', flex }: { label: string; onPress: () => void; fill: string; color?: string; flex?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={flex ? { flex: 1 } : undefined}>
    <PixelBox t={2} depth={1} padding={5} fill={fill}><Text style={[styles.btn, { color }]}>{label}</Text></PixelBox>
  </Pressable>;
}

function Card({ species, logged, sketch, onPress, isNew, now }: { species: Species; logged: boolean; sketch: boolean; onPress: () => void; isNew: boolean; now: boolean }) {
  const known = logged || sketch;
  return <Pressable accessibilityRole="button" accessibilityLabel={known ? species.common : `Unlogged ${FORM_LABEL[species.form].toLowerCase()} number ${species.no}`} onPress={onPress} style={styles.cardWrap}>
    <PixelBox t={2} depth={1} padding={3} fill={logged ? px.cream : sketch ? '#41664F' : '#2C4A39'} border={logged ? px.ink : '#0F1D15'}>
      <View style={styles.cardTop}>
        <Text style={[styles.no, !logged && { color: sketch ? '#C9E3CF' : '#7FA08A' }]}>#{pad(species.no)}</Text>
        <View style={[styles.statusDot, { backgroundColor: known ? STATUS_COLOR[species.status] : '#3F5C4B' }]} />
      </View>
      <View style={styles.spriteBox}><PlantSprite species={species} size={56} silhouette={!known} silhouetteColor="#173024" /></View>
      <Text numberOfLines={2} style={[styles.cardName, !logged && { color: sketch ? '#E8F3EA' : '#7FA08A' }]}>{known ? species.common : '? ? ?'}</Text>
      <Text style={[styles.form, !logged && { color: sketch ? '#C9E3CF' : '#7FA08A' }]}>{sketch && !logged ? 'SKETCH' : FORM_LABEL[species.form]}</Text>
      <View style={styles.pips}>{[1, 2, 3].map((i) => <View key={i} style={[styles.pip, { backgroundColor: i <= species.rarity ? (logged ? px.gold : '#7FA08A') : logged ? '#D9CDA6' : '#3F5C4B' }]} />)}</View>
      {isNew && <View style={styles.newTag}><Text style={styles.newText}>NEW</Text></View>}
      {!logged && now && <View style={[styles.newTag, { backgroundColor: px.gold }]}><Text style={[styles.newText, { color: px.ink }]}>NOW</Text></View>}
    </PixelBox>
  </Pressable>;
}

function Detail({ species, entry, sketch, accent, isNew, result, month, cellLabel, demo, onClose, onLog }: { species: Species; entry?: { count: number; firstAt: string }; sketch: boolean; accent: string; isNew: boolean; result?: LogResult; month: number; cellLabel: string; demo: boolean; onClose: () => void; onLog: () => void }) {
  const logged = !!entry;
  const known = logged || sketch;
  const photos = () => { void WebBrowser.openBrowserAsync(`https://www.inaturalist.org/taxa/search?q=${encodeURIComponent(species.sci)}`); };
  const submit = () => { void WebBrowser.openBrowserAsync('https://www.inaturalist.org/observations/new'); };
  return <View style={styles.scrim}>
    <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close entry" />
    <PixelBox padding={10}>
      <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 540 }}>
        {(isNew || result) && <View style={styles.banner}><Text style={styles.bannerText}>{isNew ? 'NEW ENTRY · ' : ''}{result ? result.text : 'LOGGED'}</Text></View>}
        <View style={styles.dHead}>
          <PixelBox t={2} depth={0} padding={4} fill={known ? '#E8F0C8' : '#2C4A39'}><PlantSprite species={species} size={84} silhouette={!known} silhouetteColor="#173024" /></PixelBox>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>ENTRY #{pad(species.no)} · {FORM_LABEL[species.form]}</Text>
            <Text style={styles.dName}>{known ? species.common : 'Unknown plant'}</Text>
            <Text style={styles.sci}>{known ? species.sci : 'Find it to reveal'}</Text>
            {known && <Text style={styles.eyebrow}>{species.family.toUpperCase()}</Text>}
          </View>
        </View>

        <View style={styles.chips}>
          {sketch && !logged && <View style={[styles.chip, { backgroundColor: '#8C7A55' }]}><Text style={styles.chipText}>SKETCH ONLY</Text></View>}
          {known && <View style={[styles.chip, { backgroundColor: STATUS_COLOR[species.status] }]}><Text style={styles.chipText}>{STATUS_LABEL[species.status]}</Text></View>}
          <View style={[styles.chip, { backgroundColor: px.ink }]}><Text style={[styles.chipText, { color: px.gold }]}>{RARITY_LABEL[species.rarity]}</Text></View>
          {inSeason(species, month) && <View style={[styles.chip, { backgroundColor: px.gold }]}><Text style={[styles.chipText, { color: px.ink }]}>IN SEASON NOW</Text></View>}
          {known && species.hazard && <View style={[styles.chip, { backgroundColor: px.coral }]}><Text style={styles.chipText}>HAZARD</Text></View>}
        </View>

        <Text style={styles.eyebrow}>HOW TO SPOT IT</Text>
        <Text style={styles.body}>{species.look}</Text>
        {species.marks.map((m, i) => <Text key={i} style={styles.bullet}>- {m}</Text>)}
        {species.lookalike && <Text style={[styles.body, { color: px.inkSoft }]}>Look-alikes: {species.lookalike}</Text>}

        <Text style={styles.eyebrow}>PEAK SEASON</Text>
        <View style={styles.months}>{MONTHS.split('').map((c, i) => {
          const on = species.season.includes(i + 1);
          return <View key={i} style={styles.monthCol}><View style={[styles.month, { backgroundColor: on ? accent : '#DDD3B0' }, i + 1 === month && styles.monthNow]} /><Text style={styles.monthLetter}>{c}</Text></View>;
        })}</View>

        <Text style={styles.eyebrow}>HABITAT</Text>
        <Text style={styles.body}>{species.habitat}</Text>

        {known ? <>
          <Text style={styles.eyebrow}>FIELD NOTE</Text>
          <Text style={styles.body}>{species.note}</Text>
          {species.hazard && <><Text style={styles.eyebrow}>CAUTION</Text><Text style={[styles.body, { color: '#B0392A' }]}>{species.hazard}</Text></>}
          <View style={styles.rule} />
          <Text style={styles.body}>{entry ? `SIGHTINGS ${entry.count} · FIRST ${entry.firstAt}` : 'Not seen outdoors yet. Log it to finish the entry.'}</Text>
        </> : <Text style={[styles.body, { marginTop: 6 }]}>Log it to unlock.</Text>}
      </ScrollView>
      {demo && <Text style={[styles.eyebrow, { marginBottom: 4 }]}>DEMO · CELL {cellLabel}</Text>}
      <View style={styles.btnRow}>
        {demo && <Button flex label={logged ? 'LOG SIGHTING' : 'LOG IT'} onPress={onLog} fill={accent} />}
        <Button label="PHOTOS" onPress={photos} fill={px.creamDeep} color={px.ink} />
        <Button label="SUBMIT" onPress={submit} fill={px.creamDeep} color={px.ink} />
        <Button label="CLOSE" onPress={onClose} fill={px.creamDeep} color={px.ink} />
      </View>
    </PixelBox>
  </View>;
}

export function DexScreen({ accent }: { accent: string }) {
  const { entries, loggedCount, total, logSighting, simulateScan, selectedCellId, now, liveLocation, sketched } = useGame();
  const month = new Date(now).getMonth() + 1;
  const [filter, setFilter] = useState<Filter>('ALL');
  const [openId, setOpenId] = useState<string | null>(null);
  const [freshId, setFreshId] = useState<string | null>(null);
  const [result, setResult] = useState<LogResult | undefined>();

  const list = useMemo(() => SPECIES.filter((s) => {
    switch (filter) {
      case 'TO FIND': return !entries[s.id];
      case 'LOGGED': return !!entries[s.id];
      case 'IN SEASON': return inSeason(s, month);
      case 'NATIVE': return s.status === 'native';
      case 'INVASIVE': return s.status === 'invasive';
      default: return true;
    }
  }), [filter, entries, month]);
  const rows = useMemo(() => { const out: (Species | null)[][] = []; for (let i = 0; i < list.length; i += 3) { const r: (Species | null)[] = list.slice(i, i + 3); while (r.length < 3) r.push(null); out.push(r); } return out; }, [list]);
  const open = SPECIES.find((s) => s.id === openId);

  const show = (r: LogOutcome) => { if (!r.ok) return; setFreshId(r.isNew ? r.species.id : null); setResult(r); setOpenId(r.species.id); };
  const scan = () => show(simulateScan());
  const logOpen = () => { if (open) show(logSighting(open.id)); };
  const openEntry = (id: string) => { setResult(undefined); setOpenId(id); };

  return <View style={styles.root}>
    <PixelBox padding={6} style={styles.gap}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>NORTH TEXAS</Text>
          <Text style={styles.title}>{String(loggedCount).padStart(2, '0')}/{total} logged</Text>
        </View>
        {!liveLocation && <Button label="SCAN (DEMO)" onPress={scan} fill={accent} />}
      </View>
      <View style={{ marginTop: 6 }}><PixelBar value={loggedCount / total} color={accent} segments={24} /></View>
      {!liveLocation && <Text style={styles.eyebrow}>DEMO LOCATION · CELL {cellTag(selectedCellId)}</Text>}
    </PixelBox>

    <View style={{ height: 36, marginBottom: 6 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4 }}>{FILTERS.map((f) => <Pressable key={f} onPress={() => setFilter(f)} accessibilityRole="button" accessibilityLabel={`Filter ${f}`}>
        <PixelBox t={2} depth={f === filter ? 0 : 1} padding={3} fill={f === filter ? accent : px.cream}><Text style={[styles.filterText, f === filter && { color: '#FFFFFF' }]}>{f}</Text></PixelBox>
      </Pressable>)}</ScrollView>
    </View>

    <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
      {rows.map((r, i) => <View key={i} style={styles.row}>{r.map((s, j) => s
        ? <Card key={s.id} species={s} logged={!!entries[s.id]} sketch={sketched.has(s.id)} isNew={freshId === s.id} now={inSeason(s, month)} onPress={() => openEntry(s.id)} />
        : <View key={`e${j}`} style={styles.cardWrap} />)}</View>)}
      {rows.length === 0 && <Text style={styles.empty}>Nothing here.</Text>}
    </ScrollView>

    {open && <Detail species={open} entry={entries[open.id]} sketch={sketched.has(open.id)} demo={!liveLocation} accent={accent} isNew={freshId === open.id} result={result?.species.id === open.id ? result : undefined} month={month} cellLabel={cellTag(selectedCellId)} onClose={() => setOpenId(null)} onLog={logOpen} />}
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: 8 }, gap: { marginBottom: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eyebrow: { fontFamily: pixelFontRegular, fontSize: 12, letterSpacing: 1, color: px.inkSoft, marginTop: 6 },
  title: { fontFamily: pixelFont, fontSize: 20, color: px.ink },
  btn: { fontFamily: pixelFont, fontSize: 12, letterSpacing: 0.6, textAlign: 'center' },
  filterText: { fontFamily: pixelFont, fontSize: 12, letterSpacing: 0.5, color: px.ink, textAlign: 'center', paddingHorizontal: 6 },
  row: { flexDirection: 'row', gap: 6, marginBottom: 4 }, cardWrap: { flex: 1, minWidth: 0 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, no: { fontFamily: pixelFontRegular, fontSize: 12, color: px.inkSoft },
  statusDot: { width: 7, height: 7 }, spriteBox: { alignItems: 'center', marginVertical: 2 },
  cardName: { fontFamily: pixelFont, fontSize: 12, lineHeight: 15, color: px.ink, textAlign: 'center', minHeight: 30 },
  form: { fontFamily: pixelFontRegular, fontSize: 12, letterSpacing: 0.6, color: px.inkSoft, textAlign: 'center' },
  pips: { flexDirection: 'row', justifyContent: 'center', gap: 3, marginTop: 2 }, pip: { width: 8, height: 8 },
  newTag: { position: 'absolute', top: 2, right: 14, backgroundColor: px.coral, paddingHorizontal: 3 }, newText: { fontFamily: pixelFont, fontSize: 12, color: '#FFFFFF' },
  empty: { fontFamily: pixelFontRegular, fontSize: 13, color: '#9DB8A5', textAlign: 'center', marginTop: 20 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(14,27,19,0.72)', justifyContent: 'center', padding: 4 },
  banner: { backgroundColor: px.gold, paddingVertical: 3, paddingHorizontal: 4, alignItems: 'center', marginBottom: 6 }, bannerText: { fontFamily: pixelFont, fontSize: 12, letterSpacing: 0.5, color: px.ink, textAlign: 'center' },
  dHead: { flexDirection: 'row', gap: 10, alignItems: 'center' }, dName: { fontFamily: pixelFont, fontSize: 19, color: px.ink, marginTop: 1 }, sci: { fontFamily: pixelFontRegular, fontSize: 13, color: px.inkSoft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 8 }, chip: { paddingHorizontal: 6, paddingVertical: 2 }, chipText: { fontFamily: pixelFont, fontSize: 12, letterSpacing: 0.6, color: '#FFFFFF' },
  months: { flexDirection: 'row', gap: 2, marginTop: 3 }, monthCol: { flex: 1, alignItems: 'center' }, month: { height: 12, alignSelf: 'stretch' }, monthNow: { borderWidth: 2, borderColor: px.ink }, monthLetter: { fontFamily: pixelFontRegular, fontSize: 12, color: px.inkSoft },
  body: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 17, color: px.ink, marginTop: 2 }, bullet: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 17, color: px.ink, marginTop: 1, paddingLeft: 4 },
  rule: { height: 2, backgroundColor: px.ink, opacity: 0.2, marginVertical: 8 }, btnRow: { flexDirection: 'row', gap: 6 },
});
