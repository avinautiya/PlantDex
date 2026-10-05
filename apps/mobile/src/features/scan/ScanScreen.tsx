import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PixelBox } from '../../components/PixelBox';
import { PixelChip } from '../../components/PixelChip';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { PlantSprite } from '../dex/PlantSprite';
import { SPECIES, type Species } from '../dex/species';
import { useGame, type LogResult } from '../game/GameProvider';
import { cellTag } from '../game/messages';
import { sightingPoints } from '../game/scoring';
import { ABUNDANCE_LABEL, CONF_LABEL, STAGE_LABEL, type Abundance, type Confidence, type Sighting, type Stage, type Verification } from '../game/types';
import { judge } from '../game/verify';
import { FieldCode } from './FieldCode';
import { NicheForm } from './NicheForm';
import type { NicheLog } from '../game/fieldSave';
import { canPickPhoto, pickPhoto, type Photo } from './photo';
import { evidence, evidencePoints, STRONG, FAIR } from '../game/evidence';
import { useNearby } from '../field/NearbyProvider';
import { saveText } from './saveFile';

type Seg = 'LOG' | 'JOURNAL' | 'VERIFY';
const STATUS_TEXT: Record<Verification, { label: string; color: string }> = {
  pending: { label: 'IN REVIEW', color: '#C99421' }, confirmed: { label: 'CONFIRMED', color: '#3F9A5A' }, needs_id: { label: 'NEEDS ID', color: '#6A6F8C' }, disputed: { label: 'DISPUTED', color: '#D9553A' },
};
const bySp = (id: string) => SPECIES.find((s) => s.id === id)!;

function Btn({ label, onPress, fill, color = '#FFFFFF', flex, disabled }: { label: string; onPress: () => void; fill: string; color?: string; flex?: boolean; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={disabled ? undefined : onPress} style={[flex && { flex: 1 }, disabled && { opacity: 0.45 }]}>
    <PixelBox t={2} depth={disabled ? 0 : 1} padding={9} fill={fill}><Text numberOfLines={1} style={[styles.btn, { color }]}>{label}</Text></PixelBox>
  </Pressable>;
}

function Section({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return <PixelBox padding={7} style={styles.gap}><Text style={styles.eyebrow}>{n} · {title}</Text>{children}</PixelBox>;
}

// ---------------------------------------------------------------- LOG

function LogForm({ accent, onJournal }: { accent: string; onJournal: () => void }) {
  const { entries, submitObservation, selectedCellId, originId, liveLocation, now } = useGame();
  const month = new Date(now).getMonth() + 1;
  const [query, setQuery] = useState('');
  const [seasonOnly, setSeasonOnly] = useState(true);
  const [more, setMore] = useState(false);
  const [seen, setSeen] = useState<ReadonlySet<number>>(new Set());
  const [picked, setPicked] = useState<string | null>(null);
  const [confidence, setConfidence] = useState<Confidence>('sure');
  const [cultivated, setCultivated] = useState(false);
  const [stage, setStage] = useState<Stage | null>(null);
  const [abundance, setAbundance] = useState<Abundance>('one');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<Photo | null>(null);
  const { nearbySci } = useNearby();
  const [result, setResult] = useState<LogResult | null>(null);
  const [niche, setNiche] = useState<null | 'search' | 'mystery'>(null);
  const [nicheDone, setNicheDone] = useState<NicheLog | null>(null);

  const q = query.trim().toLowerCase();
  // searching always looks at every plant; otherwise start with what is actually out right now
  const list = useMemo(() => SPECIES.filter((s) => (q ? true : !seasonOnly || s.season.includes(month)) && (!q || s.common.toLowerCase().includes(q) || s.sci.toLowerCase().includes(q))), [seasonOnly, q, month]);
  const sp: Species | undefined = picked ? bySp(picked) : undefined;
  const reset = () => { setNiche(null); setNicheDone(null); setMore(false); setSeen(new Set()); setPicked(null); setConfidence('sure'); setCultivated(false); setStage(null); setAbundance('one'); setNote(''); setPhoto(null); setResult(null); setQuery(''); };

  if (nicheDone) {
    return <View>
      <PixelBox padding={8} style={styles.gap}>
        <View style={styles.banner}><Text style={styles.bannerText}>SAVED TO FIELD NOTEBOOK</Text></View>
        <View style={styles.rowC}>
          {nicheDone.photoUri || nicheDone.refPhoto ? <Image source={{ uri: (nicheDone.photoUri ?? nicheDone.refPhoto) as string }} style={styles.thumbBig} /> : <View style={styles.thumbBig} />}
          <View style={{ flex: 1 }}><Text style={styles.big}>{nicheDone.name.replace(/\b\w/g, (c) => c.toUpperCase())}</Text>{nicheDone.sci ? <Text style={styles.sci}>{nicheDone.sci}</Text> : null}<Text style={[styles.body, { color: '#2F8A4A' }]}>+{nicheDone.points} points</Text></View>
        </View>
        <Text style={styles.body}>{nicheDone.status === 'needs_id' ? 'Others can now help name it. Real data like this helps scientists map where plants grow.' : 'Logged outside the PlantDex list. Every record helps map where plants grow.'}</Text>
      </PixelBox>
      <View style={styles.btnRow}><Btn flex label="LOG ANOTHER" onPress={reset} fill={accent} /><Btn flex label="MY LOGS" onPress={onJournal} fill={px.creamDeep} color={px.ink} /></View>
    </View>;
  }
  if (niche) return <NicheForm mode={niche} accent={accent} initialQuery={query} onBack={() => setNiche(null)} onDone={setNicheDone} />;

  if (result) {
    const st = STATUS_TEXT[result.sighting.status ?? 'pending'];
    return <View>
      <PixelBox padding={8} style={styles.gap}>
        <View style={styles.banner}><Text style={styles.bannerText}>{result.isNew ? 'NEW SPECIES' : 'LOGGED'}</Text></View>
        <View style={styles.rowC}>
          <PixelBox t={2} depth={0} padding={4} fill="#E8F0C8"><PlantSprite species={result.species} size={64} /></PixelBox>
          <View style={{ flex: 1 }}>
            <Text style={styles.big}>{result.species.common}</Text>
            <Text style={styles.sci}>{result.species.sci}</Text>
            <View style={[styles.chip, { backgroundColor: st.color, alignSelf: 'flex-start', marginTop: 4 }]}><Text style={styles.chipText}>{st.label}</Text></View>
          </View>
        </View>
        <Text style={styles.body}>{result.text}</Text>
        <Text style={styles.small}>{result.duplicate ? 'Repeat sighting.' : 'Half now, half when confirmed.'}</Text>
      </PixelBox>
      <View style={styles.btnRow}><Btn flex label="LOG ANOTHER" onPress={reset} fill={accent} /><Btn flex label="JOURNAL" onPress={onJournal} fill={px.creamDeep} color={px.ink} /></View>
    </View>;
  }

  const ev = sp ? evidence({ species: sp, month, nearby: nearbySci, marksChecked: seen.size, marksTotal: sp.marks.length, photo: !photo ? 'none' : photo.fresh ? 'fresh' : 'old' }) : null;
  const preview = sp && ev ? evidencePoints(sightingPoints(sp, !entries[sp.id], { photo: !!photo, cultivated }), ev) : 0;
  const tierColor = !ev ? px.inkSoft : ev.tier === 'strong' ? '#2F8A4A' : ev.tier === 'fair' ? '#C98A1B' : '#B0392A';
  return <View>
    <Section n="1" title="WHAT DID YOU SEE?">
      {!sp ? <>
        <PixelBox t={2} depth={0} padding={2} fill="#FFFBEA"><TextInput value={query} onChangeText={setQuery} placeholder="Search by name" placeholderTextColor="#9A9478" style={styles.input} accessibilityLabel="Search plants" /></PixelBox>
        {!q && <View style={styles.twoUp}>
          <View style={{ flex: 1 }}><PixelChip accent={accent} label="IN SEASON NOW" on={seasonOnly} onPress={() => setSeasonOnly(true)} /></View>
          <View style={{ flex: 1 }}><PixelChip accent={accent} label="ALL PLANTS" on={!seasonOnly} onPress={() => setSeasonOnly(false)} /></View>
        </View>}
        <View style={styles.grid}>{list.map((s) => <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={`Pick ${s.common}`} onPress={() => { setPicked(s.id); setSeen(new Set()); }} style={styles.cand}>
          <PixelBox t={2} depth={1} padding={2} fill={px.cream}><View style={{ alignItems: 'center' }}><PlantSprite species={s} size={44} /><Text numberOfLines={2} style={styles.candName}>{s.common}</Text></View></PixelBox>
        </Pressable>)}</View>
        {list.length === 0 && <Text style={styles.small}>No match in PlantDex.</Text>}
        <PixelBox t={2} depth={0} padding={7} fill={list.length === 0 ? '#FFF1C9' : '#F6EED2'} style={{ marginTop: 10 }}>
          <Text style={styles.label}>NOT IN THE LIST?</Text>
          <View style={styles.btnRow}>
            <Btn flex label="SEARCH ALL PLANTS" onPress={() => setNiche('search')} fill={accent} />
            <Btn flex label="I DON'T KNOW IT" onPress={() => setNiche('mystery')} fill={px.creamDeep} color={px.ink} />
          </View>
        </PixelBox>
      </> : <>
        <View style={styles.rowC}>
          <PixelBox t={2} depth={0} padding={3} fill="#E8F0C8"><PlantSprite species={sp} size={52} /></PixelBox>
          <View style={{ flex: 1 }}><Text style={styles.big}>{sp.common}</Text><Text style={styles.sci}>{entries[sp.id] ? 'In your dex' : 'New: +15'}</Text></View>
          <Btn label="CHANGE" onPress={() => setPicked(null)} fill={px.creamDeep} color={px.ink} />
        </View>
        <Text style={styles.label}>DOES IT LOOK LIKE THIS?</Text>
        <Text style={styles.body}>{sp.look}</Text>
        {sp.hazard && <Text style={[styles.body, { color: '#B0392A' }]}>Careful: {sp.hazard}</Text>}
        <Text style={styles.label}>TICK WHAT YOU CAN SEE</Text>
        {sp.marks.map((m, i) => { const on = seen.has(i); return <Pressable key={i} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={m} onPress={() => setSeen((cur) => { const n = new Set(cur); if (n.has(i)) n.delete(i); else n.add(i); return n; })} style={styles.markRow}>
          <View style={[styles.check, on && { backgroundColor: accent }]}>{on && <View style={styles.tick} />}</View>
          <Text style={[styles.body, { flex: 1, marginTop: 0 }]}>{m}</Text>
        </Pressable>; })}
        {sp.lookalike && <Text style={[styles.small, { marginTop: 6 }]}>Look-alikes: {sp.lookalike}</Text>}
      </>}
    </Section>

    {sp && ev && <>
      <Section n="2" title="PROVE IT">
        <View style={styles.rowC}>
          <Text style={[styles.evScore, { color: tierColor }]}>{ev.score}</Text>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: tierColor }]}>{ev.tier === 'strong' ? 'STRONG EVIDENCE' : ev.tier === 'fair' ? 'FAIR EVIDENCE' : 'WEAK EVIDENCE'}</Text>
            <View style={styles.evBar}><View style={[styles.evFill, { width: `${ev.score}%`, backgroundColor: tierColor }]} /><View style={[styles.evMark, { left: `${FAIR}%` }]} /><View style={[styles.evMark, { left: `${STRONG}%` }]} /></View>
          </View>
        </View>
        {ev.parts.map((pt) => <View key={pt.key} style={styles.evRow}>
          <View style={[styles.check, pt.got >= pt.max && { backgroundColor: '#2F8A4A' }, pt.got > 0 && pt.got < pt.max && { backgroundColor: '#E8C65A' }]}>{pt.got > 0 && <View style={styles.tick} />}</View>
          <View style={{ flex: 1 }}><Text style={[styles.body, { marginTop: 0 }]}>{pt.label} <Text style={styles.small}>+{pt.got}/{pt.max}</Text></Text>{pt.got < pt.max && <Text style={styles.small}>{pt.tip}</Text>}</View>
        </View>)}
        <View style={[styles.rowC, { marginTop: 8 }]}>
          {photo && <Image source={{ uri: photo.uri }} style={styles.thumb} accessibilityLabel="Photo preview" />}
          <Btn flex label={photo ? 'RETAKE PHOTO' : 'TAKE A PHOTO  +30'} onPress={async () => { const u = await pickPhoto(); if (u) setPhoto(u); }} fill={photo ? px.creamDeep : accent} color={photo ? px.ink : '#FFFFFF'} disabled={!canPickPhoto} />
        </View>
        <Text style={styles.small}>{ev.tier === 'strong' ? 'Strong evidence is confirmed at once and earns +10.' : ev.tier === 'fair' ? 'Fair evidence: half the points now, the rest when the community confirms.' : 'Weak evidence earns half and goes to the community to check.'}</Text>
      </Section>

      <Section n="3" title="HOW SURE ARE YOU?">
        <View style={styles.twoUp}>{(['sure', 'likely', 'unsure'] as Confidence[]).map((c) => <View key={c} style={{ flex: 1 }}><PixelChip accent={accent} label={CONF_LABEL[c]} on={confidence === c} onPress={() => setConfidence(c)} /></View>)}</View>
        <Text style={styles.small}>Not sure is fine. The community helps check.</Text>
      </Section>

      <Btn label={`SUBMIT  +${preview} PTS`} fill={accent} onPress={() => { const r = submitObservation({ speciesId: sp.id, confidence, stage, cultivated, abundance, note, photoUri: photo?.uri ?? null, evidence: ev }); if (r.ok) setResult(r); }} />
      <Text style={[styles.small, { textAlign: 'center', marginBottom: 8, color: '#C9E3CF' }]}>{liveLocation ? `Logged at your block (${cellTag(originId)})` : `Demo mode · block ${cellTag(selectedCellId)}`}</Text>

      <Pressable onPress={() => setMore((m) => !m)} accessibilityRole="button" accessibilityLabel="Optional details">
        <PixelBox padding={8} style={styles.gap} fill={px.creamDeep}><Text style={styles.moreText}>{more ? 'HIDE DETAILS' : 'ADD DETAILS FOR SCIENTISTS (OPTIONAL)'}</Text></PixelBox>
      </Pressable>
      {more && <Section n="+" title="DETAILS FOR SCIENTISTS">
        <Text style={styles.label}>WILD OR PLANTED?</Text>
        <View style={styles.chipsWrap}><PixelChip accent={accent} label="WILD" on={!cultivated} onPress={() => setCultivated(false)} /><PixelChip accent={accent} label="IN A GARDEN" on={cultivated} onPress={() => setCultivated(true)} /></View>
        <Text style={styles.label}>WHAT STAGE?</Text>
        <View style={styles.chipsWrap}>{(Object.keys(STAGE_LABEL) as Stage[]).map((st) => <PixelChip key={st} accent={accent} label={STAGE_LABEL[st]} on={stage === st} onPress={() => setStage(stage === st ? null : st)} />)}</View>
        <Text style={styles.label}>HOW MANY?</Text>
        <View style={styles.chipsWrap}>{(Object.keys(ABUNDANCE_LABEL) as Abundance[]).map((a) => <PixelChip key={a} accent={accent} label={ABUNDANCE_LABEL[a]} on={abundance === a} onPress={() => setAbundance(a)} />)}</View>
        <Text style={styles.label}>NOTE</Text>
        <PixelBox t={2} depth={0} padding={2} fill="#FFFBEA"><TextInput value={note} onChangeText={setNote} placeholder="Anything worth noting" placeholderTextColor="#9A9478" multiline style={[styles.input, { minHeight: 48 }]} accessibilityLabel="Note" /></PixelBox>
      </Section>}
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
  const { journal, resolveDispute, exportCsv, privacy, notebook } = useGame();
  const [msg, setMsg] = useState('');
  const confirmed = journal.filter((o) => (o.status ?? 'confirmed') === 'confirmed').length;
  const doExport = async () => { try { await saveText('plantdex-observations.csv', exportCsv()); setMsg(`Exported ${journal.length} observations.`); } catch { setMsg('Export was cancelled.'); } };
  return <View>
    <PixelBox padding={7} style={styles.gap}>
      <Text style={styles.big}>{journal.length} observations</Text>
      <Text style={styles.small}>{confirmed} confirmed · {privacy ? 'blurred' : 'exact-cell'} exports</Text>
      <View style={{ marginTop: 6 }}><Btn label="EXPORT CSV" onPress={doExport} fill={accent} /></View>
      {msg ? <Text style={styles.small}>{msg}</Text> : null}
    </PixelBox>
    {journal.map((o) => <ObsCard key={o.id} o={o} onResolve={resolveDispute} />)}
    {notebook.length > 0 && <Text style={[styles.label, { color: '#C9E3CF', marginTop: 12 }]}>FIELD NOTEBOOK · PLANTS OUTSIDE PLANTDEX · {notebook.length}</Text>}
    {notebook.map((n) => <PixelBox key={n.id} t={2} depth={1} padding={6} style={styles.gap}>
      <View style={styles.rowC}>
        {n.photoUri || n.refPhoto ? <Image source={{ uri: (n.photoUri ?? n.refPhoto) as string }} style={styles.thumb} /> : <View style={styles.thumb} />}
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{n.name.replace(/\b\w/g, (c) => c.toUpperCase())}</Text>
          <Text style={styles.small}>{new Date(n.at).toLocaleDateString()} · +{n.points}{n.sci ? ` · ${n.sci}` : ''}</Text>
          <View style={[styles.chip, { backgroundColor: n.status === 'needs_id' ? '#6A6F8C' : '#C99421', alignSelf: 'flex-start' }]}><Text style={styles.chipText}>{n.status === 'needs_id' ? 'NEEDS ID' : 'IN REVIEW'}</Text></View>
        </View>
      </View>
      {n.note ? <Text style={styles.body}>{n.note}</Text> : null}
    </PixelBox>)}
  </View>;
}

// ---------------------------------------------------------------- VERIFY

function Verify({ accent }: { accent: string }) {
  const { verifyItems, castVote, accuracy, verifiedCount } = useGame();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const left = verifyItems.filter((v) => !v.answer).length;
  return <View>
    <PixelBox padding={7} style={styles.gap}>
      <Text style={styles.eyebrow}>DO THE NOTES FIT THE NAME?</Text>
      <Text style={styles.big}>{accuracy === null ? 'No reviews yet' : `${accuracy}% accurate`}</Text>
      <Text style={styles.small}>{verifiedCount} reviewed · {left} waiting · simulated</Text>
    </PixelBox>
    {verifyItems.map((it) => {
      const claimed = bySp(it.claimedId), actual = bySp(it.actualId);
      const res = it.answer ? judge(it, it.answer.vote) : null;
      return <PixelBox key={it.id} t={2} depth={1} padding={6} style={styles.gap}>
        <View style={styles.rowC}>
          <PixelBox t={2} depth={0} padding={2} fill="#E8F0C8"><PlantSprite species={claimed} size={44} /></PixelBox>
          <View style={{ flex: 1 }}><Text style={styles.small}>{it.observer.toUpperCase()} LOGGED</Text><Text style={styles.cardTitle}>{claimed.common}</Text></View>
        </View>
        <Text style={styles.label}>NOTES</Text>
        <Text style={styles.body}>{it.clue}</Text>
        <Pressable onPress={() => setOpen((o) => ({ ...o, [it.id]: !o[it.id] }))} accessibilityRole="button" accessibilityLabel={`Field marks for ${claimed.common}`}>
          <Text style={[styles.link, { color: accent }]}>{open[it.id] ? 'HIDE' : 'SHOW'} FIELD MARKS</Text>
        </Pressable>
        {open[it.id] && <View><Text style={styles.body}>{claimed.look}</Text>{claimed.marks.map((m, i) => <Text key={i} style={styles.bullet}>- {m}</Text>)}</View>}
        {it.answer && res ? <View style={[styles.result, { backgroundColor: res.correct === null ? '#E6E1C8' : res.correct ? '#D4EFC0' : '#F4D5C8' }]}>
          <Text style={styles.resultTitle}>{res.correct === null ? 'NO PENALTY' : res.correct ? 'CORRECT' : 'NOT QUITE'} · +{res.points}</Text>
          <Text style={styles.body}>{it.claimedId === it.actualId ? `Fits ${claimed.common}.` : `Actually ${actual.common}.`}</Text>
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
      <View style={{ flex: 1 }}><PixelChip accent={accent} label="LOG" on={seg === 'LOG'} onPress={() => setSeg('LOG')} /></View>
      <View style={{ flex: 1 }}><PixelChip accent={accent} label={`MY LOGS ${journal.length}`} on={seg === 'JOURNAL'} onPress={() => setSeg('JOURNAL')} /></View>
      <View style={{ flex: 1 }}><PixelChip accent={accent} label={`HELP ID ${waiting}`} on={seg === 'VERIFY'} onPress={() => setSeg('VERIFY')} /></View>
    </View>
    <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 10 }} keyboardShouldPersistTaps="handled">
      {seg === 'LOG' && <LogForm accent={accent} onJournal={() => setSeg('JOURNAL')} />}
      {seg === 'JOURNAL' && <Journal accent={accent} />}
      {seg === 'VERIFY' && <Verify accent={accent} />}
      {code && <PixelBox padding={7} style={[styles.gap, { marginTop: 6 }]}><Text style={styles.eyebrow}>FIELD CODE</Text><FieldCode /></PixelBox>}
      <Pressable onPress={() => setCode((c) => !c)} accessibilityRole="button" accessibilityLabel="Safety rules"><Text style={[styles.link, { color: accent, textAlign: 'center', marginTop: 10 }]}>{code ? 'HIDE SAFETY RULES' : 'SAFETY RULES'}</Text></Pressable>
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: 8 }, gap: { marginBottom: 6 }, segRow: { flexDirection: 'row', gap: 5, marginBottom: 8, alignItems: 'stretch' },
  eyebrow: { fontFamily: pixelFont, fontSize: 15, letterSpacing: 0.4, color: px.ink, marginBottom: 6 }, label: { fontFamily: pixelFont, fontSize: 13, letterSpacing: 0.4, color: px.inkSoft, marginTop: 10, marginBottom: 4 },
  markRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 }, check: { width: 20, height: 20, borderWidth: 2, borderColor: px.ink, backgroundColor: '#FFF8E6', alignItems: 'center', justifyContent: 'center' }, tick: { width: 8, height: 8, backgroundColor: '#FFFFFF' },
  evScore: { fontFamily: pixelFont, fontSize: 30, minWidth: 54, textAlign: 'center' }, evBar: { height: 12, borderWidth: 2, borderColor: px.ink, backgroundColor: '#EDE3C2', marginTop: 4 }, evFill: { position: 'absolute', left: 0, top: 0, bottom: 0 }, evMark: { position: 'absolute', top: -2, bottom: -2, width: 2, backgroundColor: px.ink },
  evRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 6 },
  twoUp: { flexDirection: 'row', gap: 6, marginTop: 8 }, moreText: { fontFamily: pixelFont, fontSize: 13, color: px.ink, textAlign: 'center' },
  big: { fontFamily: pixelFont, fontSize: 21, color: px.ink }, sci: { fontFamily: pixelFontRegular, fontSize: 14, color: px.inkSoft }, cardTitle: { fontFamily: pixelFont, fontSize: 16, color: px.ink },
  body: { fontFamily: pixelFontRegular, fontSize: 15, lineHeight: 20, color: px.ink, marginTop: 3 }, bullet: { fontFamily: pixelFontRegular, fontSize: 15, lineHeight: 20, color: px.ink, paddingLeft: 4 },
  small: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 17, color: px.inkSoft, marginTop: 4 }, link: { fontFamily: pixelFont, fontSize: 14, letterSpacing: 0.4, marginTop: 8, paddingVertical: 6 },
  btn: { fontFamily: pixelFont, fontSize: 15, letterSpacing: 0.4, textAlign: 'center' }, btnRow: { flexDirection: 'row', gap: 6, marginTop: 6 }, rowC: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { fontFamily: pixelFontRegular, fontSize: 16, color: px.ink, paddingHorizontal: 8, paddingVertical: 9 },
  chipsRow: { gap: 4, marginTop: 6, paddingRight: 8 }, chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }, cand: { width: '31.5%' }, candName: { fontFamily: pixelFont, fontSize: 13, lineHeight: 16, color: px.ink, textAlign: 'center', minHeight: 30, marginTop: 2 },
  banner: { backgroundColor: px.gold, paddingVertical: 3, alignItems: 'center', marginBottom: 6 }, bannerText: { fontFamily: pixelFont, fontSize: 13, letterSpacing: 1, color: px.ink },
  chip: { paddingHorizontal: 6, paddingVertical: 2, marginTop: 4 }, chipText: { fontFamily: pixelFont, fontSize: 12, letterSpacing: 0.5, color: '#FFFFFF' }, thumb: { width: 46, height: 46, backgroundColor: '#DDD3B0' }, thumbBig: { width: 64, height: 64, backgroundColor: '#DDD3B0', borderWidth: 2, borderColor: px.ink },
  result: { padding: 6, marginTop: 6 }, resultTitle: { fontFamily: pixelFont, fontSize: 13, color: px.ink },
});
