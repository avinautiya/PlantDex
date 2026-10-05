import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { PixelBox } from '../../components/PixelBox';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { nicheLabel, nichePoints, parseTaxa, taxaUrl, type Taxon } from '../field/taxa';
import { useGame } from '../game/GameProvider';
import type { NicheLog } from '../game/fieldSave';
import { canPickPhoto, pickPhoto, type Photo } from './photo';
import { budgetedJson } from '../field/apiBudget';

/** Search results live for the session, so retyping a name never calls the API twice. */
const SEARCH_CACHE = new Map<string, Taxon[]>();

function Btn({ label, onPress, fill, color = '#FFFFFF', disabled }: { label: string; onPress: () => void; fill: string; color?: string; disabled?: boolean }) {
  return <Pressable style={{ flex: 1, opacity: disabled ? 0.45 : 1 }} accessibilityRole="button" accessibilityLabel={label} onPress={disabled ? undefined : onPress}>
    <PixelBox t={2} depth={disabled ? 0 : 1} padding={9} fill={fill}><Text numberOfLines={1} style={[s.btn, { color }]}>{label}</Text></PixelBox>
  </Pressable>;
}
const cap = (t: string) => t.replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * For plants PlantDex does not cover. Search iNaturalist's full plant list, or describe a mystery plant
 * so the community can help name it later. Either way it lands in the Field Notebook and earns points.
 */
export function NicheForm({ mode, accent, initialQuery, onBack, onDone }: { mode: 'search' | 'mystery'; accent: string; initialQuery: string; onBack: () => void; onDone: (entry: NicheLog) => void }) {
  const { logNiche } = useGame();
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<Taxon[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [pick, setPick] = useState<Taxon | null>(null);
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (mode !== 'search' || query.trim().length < 3) return;
    let alive = true;
    const q = query.trim().toLowerCase();
    if (SEARCH_CACHE.has(q)) return;
    const t = setTimeout(async () => {
      setStatus('loading');
      const json = await budgetedJson('inat', taxaUrl(q));
      if (!alive) return;
      if (json === null) { setStatus('error'); return; }
      const list = parseTaxa(json);
      SEARCH_CACHE.set(q, list); setResults(list); setStatus('idle');
    }, 650);
    return () => { alive = false; clearTimeout(t); };
  }, [query, mode]);

  const shown = SEARCH_CACHE.get(query.trim().toLowerCase()) ?? results;
  const submit = () => {
    const r = logNiche({ taxon: mode === 'search' ? pick : null, description: note, photoUri: photo?.uri ?? null });
    if (!r.ok) { setError(r.message); return; }
    onDone(r.entry);
  };
  const ready = mode === 'search' ? !!pick : note.trim().length >= 8;
  const pts = nichePoints(mode === 'search' ? pick : null, !!photo);

  return <View>
    <PixelBox padding={8} style={s.gap}>
      <Text style={s.title}>{mode === 'search' ? 'Search every plant' : 'A mystery plant'}</Text>
      <Text style={s.small}>{mode === 'search' ? 'Not in PlantDex? Find it among all plants on iNaturalist.' : 'Do not know it? Describe it. Others can help name it later.'}</Text>

      {mode === 'search' && !pick && <>
        <PixelBox t={2} depth={0} padding={2} fill="#FFFBEA" style={{ marginTop: 8 }}><TextInput value={query} onChangeText={setQuery} placeholder="Type a name (3+ letters)" placeholderTextColor="#9A9478" autoCorrect={false} style={s.input} accessibilityLabel="Search all plants" /></PixelBox>
        {status === 'loading' && <Text style={s.small}>Searching...</Text>}
        {status === 'error' && <Text style={s.small}>Search is unavailable right now (offline or daily limit). You can still log a mystery plant.</Text>}
        <View style={{ gap: 5, marginTop: 6 }}>{shown.map((t) => (
          <Pressable key={t.id} accessibilityRole="button" accessibilityLabel={`Pick ${t.common}`} onPress={() => setPick(t)}>
            <PixelBox t={2} depth={1} padding={5} fill={px.cream}><View style={s.row}>
              {t.photo ? <Image source={{ uri: t.photo }} style={s.thumb} /> : <View style={s.thumb} />}
              <View style={{ flex: 1 }}><Text style={s.name} numberOfLines={1}>{cap(t.common)}</Text><Text style={s.sci} numberOfLines={1}>{t.sci}{t.rank === 'genus' ? ' (group)' : ''}</Text></View>
              <Text style={[s.tag, { color: t.obs < 1000 ? '#B5483B' : px.inkSoft }]}>{nicheLabel(t)}</Text>
            </View></PixelBox>
          </Pressable>
        ))}</View>
      </>}

      {mode === 'search' && pick && <View style={[s.row, { marginTop: 8 }]}>
        {pick.photo ? <Image source={{ uri: pick.photo }} style={s.big} /> : <View style={s.big} />}
        <View style={{ flex: 1 }}><Text style={s.name}>{cap(pick.common)}</Text><Text style={s.sci}>{pick.sci}</Text><Text style={[s.tag, { marginTop: 3 }]}>{nicheLabel(pick)} · {pick.obs.toLocaleString()} records worldwide</Text></View>
        <Pressable onPress={() => setPick(null)} accessibilityRole="button" accessibilityLabel="Change plant"><Text style={[s.link, { color: accent }]}>CHANGE</Text></Pressable>
      </View>}

      {(mode === 'mystery' || pick) && <>
        <Text style={s.label}>{mode === 'mystery' ? 'WHAT DOES IT LOOK LIKE?' : 'NOTE (OPTIONAL)'}</Text>
        <PixelBox t={2} depth={0} padding={2} fill="#FFFBEA"><TextInput value={note} onChangeText={setNote} multiline placeholder={mode === 'mystery' ? 'e.g. Tall, purple spiky flowers, fuzzy leaves, by the creek' : 'Where, how many, anything odd'} placeholderTextColor="#9A9478" style={[s.input, { minHeight: 60 }]} accessibilityLabel="Description" /></PixelBox>
        <Text style={s.label}>PHOTO (+5)</Text>
        <View style={s.row}>
          {photo && <Image source={{ uri: photo.uri }} style={s.thumb} />}
          <Btn label={photo ? 'RETAKE' : 'ADD PHOTO'} onPress={async () => { const u = await pickPhoto(); if (u) setPhoto(u); }} fill={px.creamDeep} color={px.ink} disabled={!canPickPhoto} />
        </View>
        {!canPickPhoto && <Text style={s.small}>Photos arrive in the next app build.</Text>}
      </>}
      {error ? <Text style={[s.small, { color: '#B0392A' }]}>{error}</Text> : null}
    </PixelBox>
    <View style={s.btns}>
      <Btn label="BACK" onPress={onBack} fill={px.creamDeep} color={px.ink} />
      <Btn label={`SAVE  +${pts}`} onPress={submit} fill={accent} disabled={!ready} />
    </View>
  </View>;
}

const s = StyleSheet.create({
  gap: { marginBottom: 6 }, title: { fontFamily: pixelFont, fontSize: 20, color: px.ink },
  small: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 17, color: px.inkSoft, marginTop: 4 },
  input: { fontFamily: pixelFontRegular, fontSize: 16, color: px.ink, paddingHorizontal: 8, paddingVertical: 9 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 }, thumb: { width: 40, height: 40, backgroundColor: '#DDD3B0', borderWidth: 2, borderColor: px.ink }, big: { width: 64, height: 64, backgroundColor: '#DDD3B0', borderWidth: 2, borderColor: px.ink },
  name: { fontFamily: pixelFont, fontSize: 15, color: px.ink }, sci: { fontFamily: pixelFontRegular, fontSize: 13, color: px.inkSoft, fontStyle: 'italic' },
  tag: { fontFamily: pixelFont, fontSize: 11, color: px.inkSoft }, link: { fontFamily: pixelFont, fontSize: 14, padding: 6 },
  label: { fontFamily: pixelFont, fontSize: 13, color: px.inkSoft, marginTop: 10, marginBottom: 4 },
  btns: { flexDirection: 'row', gap: 6 }, btn: { fontFamily: pixelFont, fontSize: 15, textAlign: 'center' },
});
