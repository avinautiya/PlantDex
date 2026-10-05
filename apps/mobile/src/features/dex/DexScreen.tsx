import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PixelBar } from '../../components/PixelBar';
import { PixelBox } from '../../components/PixelBox';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { useDex } from './DexProvider';
import { PlantSprite } from './PlantSprite';
import { RARITY_LABEL, SPECIES, STATUS_LABEL, type Species, type Status } from './species';

const STATUS_COLOR: Record<Status, string> = { native: '#3F9A5A', introduced: '#C99421', invasive: '#D9553A' };
const FILTERS = ['ALL', 'LOGGED', 'NATIVE', 'INVASIVE'] as const;
type Filter = (typeof FILTERS)[number];
const MONTHS = 'JFMAMJJASOND';
const pad = (n: number) => String(n).padStart(3, '0');

function Button({ label, onPress, fill, color = '#FFFFFF', flex }: { label: string; onPress: () => void; fill: string; color?: string; flex?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={flex ? { flex: 1 } : undefined}>
    <PixelBox t={2} depth={1} padding={5} fill={fill}><Text style={[styles.btn, { color }]}>{label}</Text></PixelBox>
  </Pressable>;
}

function Card({ species, logged, onPress, isNew }: { species: Species; logged: boolean; onPress: () => void; isNew: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={logged ? species.common : `Unlogged plant ${species.no}`} onPress={onPress} style={styles.cardWrap}>
    <PixelBox t={2} depth={1} padding={3} fill={logged ? px.cream : '#2C4A39'} border={logged ? px.ink : '#0F1D15'}>
      <View style={styles.cardTop}>
        <Text style={[styles.no, !logged && { color: '#7FA08A' }]}>#{pad(species.no)}</Text>
        <View style={[styles.statusDot, { backgroundColor: logged ? STATUS_COLOR[species.status] : '#3F5C4B' }]} />
      </View>
      <View style={styles.spriteBox}><PlantSprite species={species} size={60} silhouette={!logged} silhouetteColor="#173024" /></View>
      <Text numberOfLines={2} style={[styles.cardName, !logged && { color: '#7FA08A' }]}>{logged ? species.common : '? ? ?'}</Text>
      <View style={styles.pips}>{[1, 2, 3].map((i) => <View key={i} style={[styles.pip, { backgroundColor: i <= species.rarity ? (logged ? px.gold : '#7FA08A') : logged ? '#D9CDA6' : '#3F5C4B' }]} />)}</View>
      {isNew && <View style={styles.newTag}><Text style={styles.newText}>NEW</Text></View>}
    </PixelBox>
  </Pressable>;
}

function Detail({ species, entry, accent, isNew, onClose, onLog }: { species: Species; entry?: { count: number; firstAt: string }; accent: string; isNew: boolean; onClose: () => void; onLog: () => void }) {
  const logged = !!entry;
  return <View style={styles.scrim}>
    <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close entry" />
    <PixelBox padding={10} style={styles.detail}>
      <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 520 }}>
        {isNew && <View style={styles.banner}><Text style={styles.bannerText}>NEW ENTRY LOGGED</Text></View>}
        <View style={styles.dHead}>
          <PixelBox t={2} depth={0} padding={4} fill={logged ? '#E8F0C8' : '#2C4A39'}><PlantSprite species={species} size={84} silhouette={!logged} silhouetteColor="#173024" /></PixelBox>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>ENTRY #{pad(species.no)}</Text>
            <Text style={styles.dName}>{logged ? species.common : 'Unlogged plant'}</Text>
            <Text style={styles.sci}>{logged ? species.sci : 'Find it to reveal its name'}</Text>
            {logged && <Text style={styles.eyebrow}>FAMILY {species.family.toUpperCase()}</Text>}
          </View>
        </View>

        <View style={styles.chips}>
          {logged && <View style={[styles.chip, { backgroundColor: STATUS_COLOR[species.status] }]}><Text style={styles.chipText}>{STATUS_LABEL[species.status]}</Text></View>}
          <View style={[styles.chip, { backgroundColor: px.ink }]}><Text style={[styles.chipText, { color: px.gold }]}>{RARITY_LABEL[species.rarity]}</Text></View>
          {logged && species.hazard && <View style={[styles.chip, { backgroundColor: px.coral }]}><Text style={styles.chipText}>HAZARD</Text></View>}
        </View>

        <Text style={styles.eyebrow}>PEAK SEASON</Text>
        <View style={styles.months}>{MONTHS.split('').map((c, i) => {
          const on = species.season.includes(i + 1);
          return <View key={i} style={styles.monthCol}><View style={[styles.month, { backgroundColor: on ? accent : '#DDD3B0' }]} /><Text style={styles.monthLetter}>{c}</Text></View>;
        })}</View>

        <Text style={styles.eyebrow}>HABITAT</Text>
        <Text style={styles.body}>{species.habitat}</Text>

        {logged ? <>
          <Text style={styles.eyebrow}>FIELD NOTE</Text>
          <Text style={styles.body}>{species.note}</Text>
          {species.hazard && <><Text style={styles.eyebrow}>CAUTION</Text><Text style={[styles.body, { color: '#B0392A' }]}>{species.hazard}</Text></>}
          <View style={styles.rule} />
          <Text style={styles.body}>SIGHTINGS {entry.count}   FIRST LOGGED {entry.firstAt}</Text>
        </> : <Text style={[styles.body, { marginTop: 6 }]}>Details unlock when you log this plant. Habitat and season are your clues.</Text>}
      </ScrollView>
      <View style={styles.btnRow}>
        <Button flex label={logged ? 'LOG SIGHTING (DEMO)' : 'LOG IT (DEMO)'} onPress={onLog} fill={accent} />
        <Button label="CLOSE" onPress={onClose} fill={px.creamDeep} color={px.ink} />
      </View>
    </PixelBox>
  </View>;
}

export function DexScreen({ accent }: { accent: string }) {
  const { entries, loggedCount, total, logSighting, simulateScan } = useDex();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [openId, setOpenId] = useState<string | null>(null);
  const [freshId, setFreshId] = useState<string | null>(null);

  const list = useMemo(() => SPECIES.filter((s) => (filter === 'ALL' ? true : filter === 'LOGGED' ? !!entries[s.id] : filter === 'NATIVE' ? s.status === 'native' : s.status === 'invasive')), [filter, entries]);
  const rows = useMemo(() => { const out: (Species | null)[][] = []; for (let i = 0; i < list.length; i += 3) { const r: (Species | null)[] = list.slice(i, i + 3); while (r.length < 3) r.push(null); out.push(r); } return out; }, [list]);
  const open = SPECIES.find((s) => s.id === openId);

  const scan = () => { const r = simulateScan(); setFreshId(r.isNew ? r.id : null); setOpenId(r.id); };
  const logOpen = () => { if (!open) return; const isNew = logSighting(open.id); if (isNew) setFreshId(open.id); };

  return <View style={styles.root}>
    <PixelBox padding={6} style={styles.gap}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>PLANTDEX · NORTH TEXAS</Text>
          <Text style={styles.title}>{String(loggedCount).padStart(2, '0')}/{total} logged</Text>
        </View>
        <Button label="SCAN (DEMO)" onPress={scan} fill={accent} />
      </View>
      <View style={{ marginTop: 6 }}><PixelBar value={loggedCount / total} color={accent} segments={24} /></View>
    </PixelBox>

    <View style={styles.filters}>{FILTERS.map((f) => <Pressable key={f} onPress={() => setFilter(f)} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`Filter ${f}`}>
      <PixelBox t={2} depth={f === filter ? 0 : 1} padding={3} fill={f === filter ? accent : px.cream}><Text style={[styles.filterText, f === filter && { color: '#FFFFFF' }]}>{f}</Text></PixelBox>
    </Pressable>)}</View>

    <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
      {rows.map((r, i) => <View key={i} style={styles.row}>{r.map((s, j) => s
        ? <Card key={s.id} species={s} logged={!!entries[s.id]} isNew={freshId === s.id} onPress={() => setOpenId(s.id)} />
        : <View key={`e${j}`} style={styles.cardWrap} />)}</View>)}
      {rows.length === 0 && <Text style={styles.empty}>Nothing here yet.</Text>}
    </ScrollView>

    {open && <Detail species={open} entry={entries[open.id]} accent={accent} isNew={freshId === open.id} onClose={() => setOpenId(null)} onLog={logOpen} />}
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: 8 }, gap: { marginBottom: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eyebrow: { fontFamily: pixelFontRegular, fontSize: 10, letterSpacing: 1, color: px.inkSoft, marginTop: 6 },
  title: { fontFamily: pixelFont, fontSize: 20, color: px.ink },
  btn: { fontFamily: pixelFont, fontSize: 11, letterSpacing: 0.6, textAlign: 'center' },
  filters: { flexDirection: 'row', gap: 4, marginBottom: 6 }, filterText: { fontFamily: pixelFont, fontSize: 10, letterSpacing: 0.5, color: px.ink, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 6, marginBottom: 4 }, cardWrap: { flex: 1 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, no: { fontFamily: pixelFontRegular, fontSize: 10, color: px.inkSoft },
  statusDot: { width: 7, height: 7 }, spriteBox: { alignItems: 'center', marginVertical: 2 },
  cardName: { fontFamily: pixelFont, fontSize: 11, color: px.ink, textAlign: 'center', minHeight: 28 },
  pips: { flexDirection: 'row', justifyContent: 'center', gap: 3, marginTop: 2 }, pip: { width: 8, height: 8 },
  newTag: { position: 'absolute', top: 2, right: 14, backgroundColor: px.coral, paddingHorizontal: 3 }, newText: { fontFamily: pixelFont, fontSize: 9, color: '#FFFFFF' },
  empty: { fontFamily: pixelFontRegular, fontSize: 12, color: '#9DB8A5', textAlign: 'center', marginTop: 20 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(14,27,19,0.72)', justifyContent: 'center', padding: 4 },
  detail: {}, banner: { backgroundColor: px.gold, paddingVertical: 3, alignItems: 'center', marginBottom: 6 }, bannerText: { fontFamily: pixelFont, fontSize: 12, letterSpacing: 1, color: px.ink },
  dHead: { flexDirection: 'row', gap: 10, alignItems: 'center' }, dName: { fontFamily: pixelFont, fontSize: 19, color: px.ink, marginTop: 1 }, sci: { fontFamily: pixelFontRegular, fontSize: 12, color: px.inkSoft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 8 }, chip: { paddingHorizontal: 6, paddingVertical: 2 }, chipText: { fontFamily: pixelFont, fontSize: 10, letterSpacing: 0.6, color: '#FFFFFF' },
  months: { flexDirection: 'row', gap: 2, marginTop: 3 }, monthCol: { flex: 1, alignItems: 'center' }, month: { height: 12, alignSelf: 'stretch' }, monthLetter: { fontFamily: pixelFontRegular, fontSize: 10, color: px.inkSoft },
  body: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 17, color: px.ink, marginTop: 2 }, rule: { height: 2, backgroundColor: px.ink, opacity: 0.2, marginVertical: 8 },
  btnRow: { flexDirection: 'row', gap: 6, marginTop: 8 },
});
