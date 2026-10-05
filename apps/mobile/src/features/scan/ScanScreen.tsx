import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PixelBox } from '../../components/PixelBox';
import { PixelChip } from '../../components/PixelChip';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { FORM_LABEL, type Form } from '../dex/fieldGuide';
import { PlantSprite } from '../dex/PlantSprite';
import { SPECIES, type Species } from '../dex/species';
import { useGame, type LogResult } from '../game/GameProvider';
import { cellTag } from '../game/messages';
import { sightingPoints } from '../game/scoring';
import { ABUNDANCE_LABEL, CONF_LABEL, STAGE_LABEL, type Abundance, type Confidence, type Sighting, type Stage, type Verification } from '../game/types';
import { judge } from '../game/verify';
import { FieldCode } from './FieldCode';
import { canPickPhoto, pickPhoto } from './photo';
import { saveText } from './saveFile';

type Seg = 'LOG' | 'JOURNAL' | 'VERIFY';
const FORMS: ('ANY' | Form)[] = ['ANY', 'wildflower', 'tree', 'shrub', 'grass', 'cactus', 'vine'];
const STATUS_TEXT: Record<Verification, { label: string; color: string }> = {
  pending: { label: 'IN REVIEW', color: '#C99421' }, confirmed: { label: 'CONFIRMED', color: '#3F9A5A' }, needs_id: { label: 'NEEDS ID', color: '#6A6F8C' }, disputed: { label: 'DISPUTED', color: '#D9553A' },
};
const bySp = (id: string) => SPECIES.find((s) => s.id === id)!;

function Btn({ label, onPress, fill, color = '#FFFFFF', flex, disabled }: { label: string; onPress: () => void; fill: string; color?: string; flex?: boolean; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={disabled ? undefined : onPress} style={[flex && { flex: 1 }, disabled && { opacity: 0.45 }]}>
    <PixelBox t={2} depth={disabled ? 0 : 1} padding={5} fill={fill}><Text style={[styles.btn, { color }]}>{label}</Text></PixelBox>
  </Pressable>;
}

function Section({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return <PixelBox padding={7} style={styles.gap}><Text style={styles.eyebrow}>{n} · {title}</Text>{children}</PixelBox>;
}

// ---------------------------------------------------------------- LOG

function LogForm({ accent, onJournal }: { accent: string; onJournal: () => void }) {
  const { entries, submitObservation, selectedCellId, now, privacy } = useGame();
  const month = new Date(now).getMonth() + 1;
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<'ANY' | Form>('ANY');
  const [seasonOnly, setSeasonOnly] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [confidence, setConfidence] = useState<Confidence>('sure');
  const [cultivated, setCultivated] = useState(false);
  const [stage, setStage] = useState<Stage | null>(null);
  const [abundance, setAbundance] = useState<Abundance>('one');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [result, setResult] = useState<LogResult | null>(null);

  const q = query.trim().toLowerCase();
  const list = useMemo(() => SPECIES.filter((s) => (form === 'ANY' || s.form === form) && (!seasonOnly || s.season.includes(month)) && (!q || s.common.toLowerCase().includes(q) || s.sci.toLowerCase().includes(q))), [form, seasonOnly, q, month]);
  const sp: Species | undefined = picked ? bySp(picked) : undefined;
  const reset = () => { setPicked(null); setConfidence('sure'); setCultivated(false); setStage(null); setAbundance('one'); setNote(''); setPhoto(null); setResult(null); setQuery(''); };

  if (result) {
    const st = STATUS_TEXT[result.sighting.status ?? 'pending'];
    return <View>
      <PixelBox padding={8} style={styles.gap}>
        <View style={styles.banner}><Text style={styles.bannerText}>{result.isNew ? 'NEW SPECIES LOGGED' : 'OBSERVATION LOGGED'}</Text></View>
        <View style={styles.rowC}>
          <PixelBox t={2} depth={0} padding={4} fill="#E8F0C8"><PlantSprite species={result.species} size={64} /></PixelBox>
          <View style={{ flex: 1 }}>
            <Text style={styles.big}>{result.species.common}</Text>
            <Text style={styles.sci}>{result.species.sci}</Text>
            <View style={[styles.chip, { backgroundColor: st.color, alignSelf: 'flex-start', marginTop: 4 }]}><Text style={styles.chipText}>{st.label}</Text></View>
          </View>
        </View>
        <Text style={styles.body}>{result.text}</Text>
        <Text style={styles.small}>{result.sighting.confidence === 'unsure' ? 'Marked NOT SURE: the community will help identify it.' : 'Sent for community review. Reviews usually come back within a minute in this demo (simulated).'}</Text>
      </PixelBox>
      <View style={styles.btnRow}><Btn flex label="LOG ANOTHER" onPress={reset} fill={accent} /><Btn flex label="OPEN JOURNAL" onPress={onJournal} fill={px.creamDeep} color={px.ink} /></View>
    </View>;
  }

  const preview = sp ? sightingPoints(sp, !entries[sp.id], { photo: !!photo, cultivated }) : 0;
  return <View>
    <Section n="1" title="WHAT DID YOU SEE?">
      {!sp ? <>
        <PixelBox t={2} depth={0} padding={2} fill="#FFFBEA"><TextInput value={query} onChangeText={setQuery} placeholder="Search by name" placeholderTextColor="#9A9478" style={styles.input} accessibilityLabel="Search plants" /></PixelBox>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {FORMS.map((f) => <PixelChip key={f} accent={accent} small label={f === 'ANY' ? 'ANY' : FORM_LABEL[f]} on={form === f} onPress={() => setForm(f)} />)}
          <PixelChip accent={accent} small label="IN SEASON" on={seasonOnly} onPress={() => setSeasonOnly((v) => !v)} />
        </ScrollView>
        <View style={styles.grid}>{list.map((s) => <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={`Pick ${s.common}`} onPress={() => setPicked(s.id)} style={styles.cand}>
          <PixelBox t={2} depth={1} padding={2} fill={px.cream}><View style={{ alignItems: 'center' }}><PlantSprite species={s} size={40} /><Text numberOfLines={2} style={styles.candName}>{s.common}</Text></View></PixelBox>
        </Pressable>)}</View>
        {list.length === 0 && <Text style={styles.small}>No match. Try ANY, or clear the search.</Text>}
        <Text style={styles.small}>Not sure what it is? Filter by plant type, then compare the field marks below each pick.</Text>
      </> : <>
        <View style={styles.rowC}>
          <PixelBox t={2} depth={0} padding={3} fill="#E8F0C8"><PlantSprite species={sp} size={52} /></PixelBox>
          <View style={{ flex: 1 }}><Text style={styles.big}>{sp.common}</Text><Text style={styles.sci}>{entries[sp.id] ? 'Already in your dex' : 'New to your dex: +15 bonus'}</Text></View>
          <Btn label="CHANGE" onPress={() => setPicked(null)} fill={px.creamDeep} color={px.ink} />
        </View>
        <Text style={styles.eyebrow}>DOES IT MATCH?</Text>
        <Text style={styles.body}>{sp.look}</Text>
        {sp.marks.map((m, i) => <Text key={i} style={styles.bullet}>- {m}</Text>)}
        {sp.lookalike && <Text style={[styles.body, { color: px.inkSoft }]}>Look-alikes: {sp.lookalike}</Text>}
        {sp.hazard && <Text style={[styles.body, { color: '#B0392A' }]}>Caution: {sp.hazard}</Text>}
      </>}
    </Section>

    {sp && <>
      <Section n="2" title="HOW SURE ARE YOU?">
        <View style={styles.chipsWrap}>{(['sure', 'likely', 'unsure'] as Confidence[]).map((c) => <PixelChip key={c} accent={accent} label={CONF_LABEL[c]} on={confidence === c} onPress={() => setConfidence(c)} />)}</View>
        <Text style={styles.small}>Honest uncertainty is valuable: it sends your sighting to reviewers who can identify it.</Text>
      </Section>

      <Section n="3" title="DETAILS FOR SCIENCE">
        <Text style={styles.label}>WILD OR PLANTED?</Text>
        <View style={styles.chipsWrap}><PixelChip accent={accent} label="WILD" on={!cultivated} onPress={() => setCultivated(false)} /><PixelChip accent={accent} label="PLANTED / GARDEN" on={cultivated} onPress={() => setCultivated(true)} /></View>
        <Text style={styles.label}>WHAT IS IT DOING? (SEASON DATA)</Text>
        <View style={styles.chipsWrap}>{(Object.keys(STAGE_LABEL) as Stage[]).map((s) => <PixelChip key={s} small accent={accent} label={STAGE_LABEL[s]} on={stage === s} onPress={() => setStage(stage === s ? null : s)} />)}</View>
        <Text style={styles.label}>HOW MANY?</Text>
        <View style={styles.chipsWrap}>{(Object.keys(ABUNDANCE_LABEL) as Abundance[]).map((a) => <PixelChip key={a} accent={accent} label={ABUNDANCE_LABEL[a]} on={abundance === a} onPress={() => setAbundance(a)} />)}</View>
        <Text style={styles.label}>NOTE (OPTIONAL)</Text>
        <PixelBox t={2} depth={0} padding={2} fill="#FFFBEA"><TextInput value={note} onChangeText={setNote} placeholder="Where, what it was growing on, anything odd" placeholderTextColor="#9A9478" multiline style={[styles.input, { minHeight: 44 }]} accessibilityLabel="Note" /></PixelBox>
        <Text style={styles.label}>PHOTO (+5)</Text>
        <View style={styles.rowC}>
          {photo && <Image source={{ uri: photo }} style={styles.thumb} accessibilityLabel="Photo preview" />}
          <Btn label={photo ? 'RETAKE' : 'ADD PHOTO'} onPress={async () => { const u = await pickPhoto(); if (u) setPhoto(u); }} fill={px.creamDeep} color={px.ink} disabled={!canPickPhoto} />
          {photo && <Btn label="REMOVE" onPress={() => setPhoto(null)} fill={px.creamDeep} color={px.ink} />}
        </View>
        {!canPickPhoto && <Text style={styles.small}>Photo capture arrives with the next native build.</Text>}
      </Section>

      <Section n="4" title="SUBMIT">
        <Text style={styles.body}>Logs into map cell {cellTag(selectedCellId)}. {privacy ? 'Exports blur this to about 1 km.' : 'Exports use the cell location (about 150 m).'} Exact GPS is never stored.</Text>
        <Text style={styles.body}>Worth about +{preview} points{cultivated ? ' (planted plants count for half)' : ''}.</Text>
        <View style={{ marginTop: 6 }}><Btn label="SUBMIT OBSERVATION" fill={accent} onPress={() => setResult(submitObservation({ speciesId: sp.id, confidence, stage, cultivated, abundance, note, photoUri: photo }))} /></View>
      </Section>
    </>}
  </View>;
}

// ---------------------------------------------------------------- JOURNAL

function ObsCard({ o, onResolve }: { o: Sighting; onResolve: (id: string, accept: boolean) => void }) {
  const sp = bySp(o.speciesId);
  const st = STATUS_TEXT[o.status ?? 'confirmed'];
  const sug = o.suggestedId ? bySp(o.suggestedId) : undefined;
  return <PixelBox t={2} depth={1} padding={6} style={styles.gap}>
    <View style={styles.rowC}>
      {o.photoUri ? <Image source={{ uri: o.photoUri }} style={styles.thumb} accessibilityLabel="Observation photo" /> : <PixelBox t={2} depth={0} padding={2} fill="#E8F0C8"><PlantSprite species={sp} size={40} /></PixelBox>}
      <View style={{ flex: 1 }}>
        <Text style={styles.cardTitle}>{sp.common}</Text>
        <Text style={styles.small}>{new Date(o.at).toLocaleDateString()} · CELL {cellTag(o.cellId)} · +{o.points}</Text>
        <View style={styles.chipsWrap}>
          <View style={[styles.chip, { backgroundColor: st.color }]}><Text style={styles.chipText}>{st.label}</Text></View>
          {o.stage && <View style={[styles.chip, { backgroundColor: px.ink }]}><Text style={styles.chipText}>{STAGE_LABEL[o.stage].split(' ')[0]}</Text></View>}
          {o.cultivated && <View style={[styles.chip, { backgroundColor: '#8C7A55' }]}><Text style={styles.chipText}>PLANTED</Text></View>}
        </View>
      </View>
    </View>
    {o.note && <Text style={styles.body}>{o.note}</Text>}
    {o.status === 'disputed' && sug && <View style={{ marginTop: 6 }}>
      <Text style={[styles.body, { color: '#B0392A' }]}>Reviewers suggest {sug.common}. Compare the field marks, then decide.</Text>
      <View style={styles.btnRow}><Btn flex label={`ACCEPT ${sug.common.toUpperCase()}`} onPress={() => onResolve(o.id, true)} fill="#3F9A5A" /><Btn flex label="KEEP MINE" onPress={() => onResolve(o.id, false)} fill={px.creamDeep} color={px.ink} /></View>
    </View>}
  </PixelBox>;
}

function Journal({ accent }: { accent: string }) {
  const { journal, resolveDispute, exportCsv, privacy } = useGame();
  const [msg, setMsg] = useState('');
  const confirmed = journal.filter((o) => (o.status ?? 'confirmed') === 'confirmed').length;
  const doExport = async () => { try { await saveText('plantdex-observations.csv', exportCsv()); setMsg(`Exported ${journal.length} observations.`); } catch { setMsg('Export was cancelled.'); } };
  return <View>
    <PixelBox padding={7} style={styles.gap}>
      <Text style={styles.eyebrow}>YOUR DATA</Text>
      <Text style={styles.big}>{journal.length} observations</Text>
      <Text style={styles.small}>{confirmed} confirmed · locations {privacy ? 'blurred to about 1 km' : 'at cell level (about 150 m)'} in exports</Text>
      <View style={{ marginTop: 6 }}><Btn label="EXPORT CSV" onPress={doExport} fill={accent} /></View>
      {msg ? <Text style={styles.small}>{msg}</Text> : null}
    </PixelBox>
    {journal.map((o) => <ObsCard key={o.id} o={o} onResolve={resolveDispute} />)}
  </View>;
}

// ---------------------------------------------------------------- VERIFY

function Verify({ accent }: { accent: string }) {
  const { verifyItems, castVote, accuracy, verifiedCount } = useGame();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const left = verifyItems.filter((v) => !v.answer).length;
  return <View>
    <PixelBox padding={7} style={styles.gap}>
      <Text style={styles.eyebrow}>COMMUNITY REVIEW · SPOT THE MISTAKE</Text>
      <Text style={styles.big}>{accuracy === null ? 'No reviews yet' : `${accuracy}% accurate`}</Text>
      <Text style={styles.small}>{verifiedCount} reviewed · {left} waiting today. Does the observer&apos;s description fit the species they named? Check its field marks. Observations here are simulated; real ones need online play.</Text>
    </PixelBox>
    {verifyItems.map((it) => {
      const claimed = bySp(it.claimedId), actual = bySp(it.actualId);
      const res = it.answer ? judge(it, it.answer.vote) : null;
      return <PixelBox key={it.id} t={2} depth={1} padding={6} style={styles.gap}>
        <View style={styles.rowC}>
          <PixelBox t={2} depth={0} padding={2} fill="#E8F0C8"><PlantSprite species={claimed} size={44} /></PixelBox>
          <View style={{ flex: 1 }}><Text style={styles.small}>{it.observer.toUpperCase()} LOGGED</Text><Text style={styles.cardTitle}>{claimed.common}</Text></View>
        </View>
        <Text style={styles.label}>OBSERVER&apos;S NOTES</Text>
        <Text style={styles.body}>{it.clue}</Text>
        <Pressable onPress={() => setOpen((o) => ({ ...o, [it.id]: !o[it.id] }))} accessibilityRole="button" accessibilityLabel={`Field marks for ${claimed.common}`}>
          <Text style={[styles.link, { color: accent }]}>{open[it.id] ? 'HIDE' : 'SHOW'} FIELD MARKS FOR {claimed.common.toUpperCase()}</Text>
        </Pressable>
        {open[it.id] && <View><Text style={styles.body}>{claimed.look}</Text>{claimed.marks.map((m, i) => <Text key={i} style={styles.bullet}>- {m}</Text>)}</View>}
        {it.answer && res ? <View style={[styles.result, { backgroundColor: res.correct === null ? '#E6E1C8' : res.correct ? '#D4EFC0' : '#F4D5C8' }]}>
          <Text style={styles.resultTitle}>{res.correct === null ? 'NO PENALTY' : res.correct ? 'CORRECT' : 'NOT QUITE'} · +{res.points}</Text>
          <Text style={styles.body}>{it.claimedId === it.actualId ? `The notes fit ${claimed.common}.` : `The notes actually describe ${actual.common}, not ${claimed.common}.`}</Text>
        </View> : <View style={styles.btnRow}>
          <Btn flex label="AGREE" onPress={() => castVote(it.id, 'agree')} fill="#3F9A5A" />
          <Btn flex label="DISAGREE" onPress={() => castVote(it.id, 'disagree')} fill={px.coral} />
          <Btn flex label="NOT SURE" onPress={() => castVote(it.id, 'unsure')} fill={px.creamDeep} color={px.ink} />
        </View>}
      </PixelBox>;
    })}
  </View>;
}

// ---------------------------------------------------------------- SHELL

export function ScanScreen({ accent }: { accent: string }) {
  const { journal, verifyItems } = useGame();
  const [seg, setSeg] = useState<Seg>('LOG');
  const [code, setCode] = useState(false);
  const waiting = verifyItems.filter((v) => !v.answer).length;
  return <View style={styles.root}>
    <View style={styles.segRow}>
      <PixelChip accent={accent} label="LOG" on={seg === 'LOG'} onPress={() => setSeg('LOG')} />
      <PixelChip accent={accent} label={`JOURNAL ${journal.length}`} on={seg === 'JOURNAL'} onPress={() => setSeg('JOURNAL')} />
      <PixelChip accent={accent} label={`VERIFY ${waiting}`} on={seg === 'VERIFY'} onPress={() => setSeg('VERIFY')} />
      <View style={{ flex: 1 }} />
      <PixelChip accent={accent} small label="FIELD CODE" on={code} onPress={() => setCode((c) => !c)} />
    </View>
    <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 10 }} keyboardShouldPersistTaps="handled">
      {code && <PixelBox padding={7} style={styles.gap}><Text style={styles.eyebrow}>FIELD CODE</Text><FieldCode /></PixelBox>}
      {seg === 'LOG' && <LogForm accent={accent} onJournal={() => setSeg('JOURNAL')} />}
      {seg === 'JOURNAL' && <Journal accent={accent} />}
      {seg === 'VERIFY' && <Verify accent={accent} />}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: 8 }, gap: { marginBottom: 6 }, segRow: { flexDirection: 'row', gap: 4, marginBottom: 6, alignItems: 'center' },
  eyebrow: { fontFamily: pixelFontRegular, fontSize: 10, letterSpacing: 1, color: px.inkSoft, marginBottom: 4 }, label: { fontFamily: pixelFontRegular, fontSize: 10, letterSpacing: 1, color: px.inkSoft, marginTop: 8, marginBottom: 3 },
  big: { fontFamily: pixelFont, fontSize: 19, color: px.ink }, sci: { fontFamily: pixelFontRegular, fontSize: 12, color: px.inkSoft }, cardTitle: { fontFamily: pixelFont, fontSize: 15, color: px.ink },
  body: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 17, color: px.ink, marginTop: 3 }, bullet: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 17, color: px.ink, paddingLeft: 4 },
  small: { fontFamily: pixelFontRegular, fontSize: 11, lineHeight: 15, color: px.inkSoft, marginTop: 3 }, link: { fontFamily: pixelFont, fontSize: 10, letterSpacing: 0.6, marginTop: 6 },
  btn: { fontFamily: pixelFont, fontSize: 11, letterSpacing: 0.6, textAlign: 'center' }, btnRow: { flexDirection: 'row', gap: 6, marginTop: 6 }, rowC: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { fontFamily: pixelFontRegular, fontSize: 14, color: px.ink, paddingHorizontal: 6, paddingVertical: 5 },
  chipsRow: { gap: 4, marginTop: 6, paddingRight: 8 }, chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 }, cand: { width: '23.6%' }, candName: { fontFamily: pixelFont, fontSize: 9, color: px.ink, textAlign: 'center', minHeight: 24 },
  banner: { backgroundColor: px.gold, paddingVertical: 3, alignItems: 'center', marginBottom: 6 }, bannerText: { fontFamily: pixelFont, fontSize: 12, letterSpacing: 1, color: px.ink },
  chip: { paddingHorizontal: 6, paddingVertical: 2, marginTop: 4 }, chipText: { fontFamily: pixelFont, fontSize: 10, letterSpacing: 0.5, color: '#FFFFFF' }, thumb: { width: 46, height: 46, backgroundColor: '#DDD3B0' },
  result: { padding: 6, marginTop: 6 }, resultTitle: { fontFamily: pixelFont, fontSize: 12, color: px.ink },
});
