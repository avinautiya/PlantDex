import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PixelBar } from '../../components/PixelBar';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { REGIONS } from './encounter';
import { campRecipes, fieldbook, trailRank, type CampRecipe } from './fieldbook';
import { LORE } from './story';
import type { RpgState } from './types';

type Props = { rpg: RpgState; accent: string; onClaim: (id: string) => void; onCraft: (id: CampRecipe['id']) => void };

/** Small optional goals make every detour useful; completed stamps never reset. */
export function TrailBook({ rpg, accent, onClaim, onCraft }: Props) {
  const [filter, setFilter] = useState<'nearby' | 'all' | 'ready'>('nearby');
  const cards = fieldbook(rpg), rank = trailRank(rpg);
  const region = rpg.pos.map in REGIONS ? rpg.pos.map : null;
  const visible = cards.filter((c) => filter === 'ready' ? c.ready : filter === 'all' || !region || c.region === region || c.region === 'greenwood');
  const sorted = [...visible].sort((a, b) => Number(b.ready) - Number(a.ready) || Number(a.claimed) - Number(b.claimed));
  const ready = cards.filter((c) => c.ready).length;
  return <View style={s.body}>
    <Text style={s.title}>{rank.title.toUpperCase()}</Text>
    <Text style={s.copy}>{rank.stamps}/{rank.total} stamps · {rank.next === null ? 'Your fieldbook is complete.' : `${rank.next - rank.stamps} to your next rank`}</Text>
    <PixelBar value={rank.stamps / rank.total} color={accent} segments={24} />
    <View style={s.row}>{(['nearby', 'ready', 'all'] as const).map((f) => <Pressable key={f} accessibilityRole="button" accessibilityState={{ selected: filter === f }} onPress={() => setFilter(f)} style={[s.filter, filter === f && { backgroundColor: accent }]}><Text style={[s.label, filter === f && { color: '#FFFFFF' }]}>{f === 'ready' ? `READY ${ready}` : f.toUpperCase()}</Text></Pressable>)}</View>
    {sorted.length === 0 && <Text style={s.copy}>No stamps ready yet. Search a side trail or befriend a new plant.</Text>}
    {sorted.map((c) => <View key={c.id} style={[s.card, c.claimed && { opacity: 0.6 }, c.ready && { borderColor: accent }]}>
      <Text style={s.region}>{c.region === 'greenwood' ? 'GREENWOOD' : REGIONS[c.region].title.toUpperCase()}</Text>
      <Text style={s.title}>{c.title}</Text>
      <Text style={s.copy}>{c.hint}</Text>
      <View style={s.row}><Text style={s.label}>{c.value}/{c.goal}</Text><View style={{ flex: 1 }}><PixelBar value={c.value / c.goal} color={accent} segments={10} /></View></View>
      <Text style={s.copy}>{c.reward.dew} dew{c.reward.seeds ? ` · ${c.reward.seeds} seeds` : ''}{c.reward.nectar ? ` · ${c.reward.nectar} nectar` : ''}</Text>
      {c.ready ? <Pressable accessibilityRole="button" accessibilityLabel={`Claim ${c.title}`} onPress={() => onClaim(c.id)} style={[s.claim, { backgroundColor: accent }]}><Text style={[s.label, { color: '#FFFFFF' }]}>STAMP + COLLECT</Text></Pressable> : c.claimed ? <Text style={[s.label, { color: accent }]}>STAMPED</Text> : null}
    </View>)}
    <Text style={[s.title, { marginTop: 8 }]}>TRAIL KIT</Text>
    <Text style={s.copy}>Spend gathered supplies to stay out longer. The home greenhouse still heals for free.</Text>
    {campRecipes(rpg).map((recipe) => <View key={recipe.id} style={s.card}>
      <Text style={s.title}>{recipe.title}</Text><Text style={s.copy}>{recipe.hint}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Make ${recipe.title}`} disabled={!recipe.available} onPress={() => onCraft(recipe.id)} style={[s.claim, { backgroundColor: recipe.available ? accent : '#D8CEB7' }]}><Text style={[s.label, recipe.available && { color: '#FFFFFF' }]}>{recipe.dew} DEW{recipe.seeds ? ` + ${recipe.seeds} SEEDS` : ''}</Text></Pressable>
    </View>)}
  </View>;
}

export function StoryJournal({ rpg }: { rpg: RpgState }) {
  const found = [1, 2, 3, 4, 5].filter((n) => rpg.flags[`note${n}`]);
  return <View style={s.body}>
    <Text style={s.title}>THE ELDER&apos;S LOST PAGES</Text><Text style={s.copy}>{found.length}/5 found. The scattered pages tell what Greenwood forgot.</Text>
    {[1, 2, 3, 4, 5].map((n) => <View key={n} style={s.card}><Text style={s.region}>PAGE {n} · {['PRAIRIE', 'TIMBERS', 'CREEK', 'BRICKFIELD', 'SEED VAULT'][n - 1]}</Text>{rpg.flags[`note${n}`] ? LORE[n].map((line, i) => <Text key={i} style={s.copy}>{line}</Text>) : <Text style={[s.copy, { color: px.inkSoft }]}>Still missing. Look for a golden page off the main path.</Text>}</View>)}
  </View>;
}

const s = StyleSheet.create({
  body: { gap: 8 }, title: { fontFamily: pixelFont, fontSize: 17, color: px.ink },
  copy: { fontFamily: pixelFontRegular, fontSize: 14, lineHeight: 19, color: px.ink, flexShrink: 1 },
  region: { fontFamily: pixelFontRegular, fontSize: 12, color: px.inkSoft },
  label: { fontFamily: pixelFont, fontSize: 13, color: px.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  filter: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: px.creamDeep, borderWidth: 2, borderColor: px.ink },
  card: { borderWidth: 2, borderColor: '#CFC3A0', backgroundColor: '#FFF9E8', padding: 9, gap: 5 },
  claim: { minHeight: 44, borderWidth: 2, borderColor: px.ink, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
