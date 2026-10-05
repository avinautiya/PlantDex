import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PixelBox } from '../../components/PixelBox';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { useGame } from '../game/GameProvider';
import { CHEST_TRACK, lootText, type Loot } from '../game/rewards';

/** Daily chest on a 7-day track, plus a reward for every field level. Loot feeds both the field (XP) and Adventure. */
export function RewardsCard({ accent }: { accent: string }) {
  const { chest, openChest, levelRewards, claimLevel } = useGame();
  const [got, setGot] = useState<{ title: string; loot: Loot } | null>(null);
  const waiting = levelRewards.filter((r) => !r.claimed);
  return <PixelBox padding={8} style={s.gap}>
    <View style={s.head}>
      <Text style={s.title}>Daily chest</Text>
      <Text style={[s.day, { color: accent }]}>DAY {chest.day} OF 7</Text>
    </View>
    <View style={s.track}>{CHEST_TRACK.map((l, i) => {
      const d = i + 1, done = d < chest.day || (d === chest.day && chest.claimed), now = d === chest.day && !chest.claimed;
      return <View key={d} style={[s.cell, done && { backgroundColor: accent }, now && { borderColor: px.gold, backgroundColor: '#FFF1C9' }, d === 7 && s.big]}>
        <Text style={[s.cellDay, done && { color: '#FFFFFF' }]}>{d}</Text>
        <View style={[s.lid, { backgroundColor: done ? '#FFFFFF' : d === 7 ? px.gold : '#A3622F' }]} />
        <View style={[s.box, { backgroundColor: done ? '#FFFFFF' : d === 7 ? '#C98A1B' : '#7A4B2A' }]} />
        <Text style={[s.cellXp, done && { color: '#FFFFFF' }]}>{l.xp}</Text>
      </View>;
    })}</View>
    <Text style={s.small}>Today: {lootText(chest.loot)}</Text>
    {chest.claimed ? <Text style={s.hint}>Opened today. Come back tomorrow for day {(chest.day % 7) + 1}. Miss a day and the track restarts.</Text>
      : chest.ready ? <Pressable accessibilityRole="button" accessibilityLabel="Open daily chest" onPress={() => { const l = openChest(); if (l) setGot({ title: `Day ${chest.day} chest`, loot: l }); }} style={{ marginTop: 8 }}>
        <PixelBox t={2} depth={1} padding={10} fill={px.gold}><Text style={[s.btn, { color: px.ink }]}>OPEN TODAY&apos;S CHEST</Text></PixelBox>
      </Pressable>
      : <Text style={s.hint}>Unlock it today: log a plant, walk 0.5 km, review an ID or finish a quest.</Text>}
    {got && <View style={s.got}><Text style={s.gotTitle}>{got.title}</Text><Text style={s.gotLoot}>{lootText(got.loot)}</Text><Text style={s.small}>Dew, seeds and nectar go to your Adventure bag.</Text></View>}

    {waiting.length > 0 && <View style={{ marginTop: 12 }}>
      <Text style={s.eyebrow}>LEVEL REWARDS</Text>
      {waiting.map((r) => <View key={r.level} style={s.levelRow}>
        <View style={{ flex: 1 }}><Text style={s.levelTitle}>Level {r.level}{r.level % 5 === 0 ? ' · BIG' : ''}</Text><Text style={s.small}>{lootText(r.loot)}</Text></View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Claim level ${r.level}`} onPress={() => { const l = claimLevel(r.level); if (l) setGot({ title: `Level ${r.level} reward`, loot: l }); }}>
          <PixelBox t={2} depth={1} padding={8} fill={accent}><Text style={s.btn}>CLAIM</Text></PixelBox>
        </Pressable>
      </View>)}
    </View>}
  </PixelBox>;
}

const s = StyleSheet.create({
  gap: { marginBottom: 6 }, head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontFamily: pixelFont, fontSize: 20, color: px.ink }, day: { fontFamily: pixelFont, fontSize: 14 },
  track: { flexDirection: 'row', gap: 4, marginTop: 8 },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 4, borderWidth: 2, borderColor: px.ink, backgroundColor: '#F6EED2' }, big: { flex: 1.3 },
  cellDay: { fontFamily: pixelFont, fontSize: 12, color: px.ink }, cellXp: { fontFamily: pixelFontRegular, fontSize: 11, color: px.inkSoft },
  lid: { width: 22, height: 6, marginTop: 3, borderWidth: 1, borderColor: px.ink }, box: { width: 22, height: 10, borderWidth: 1, borderColor: px.ink, marginBottom: 2 },
  small: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 17, color: px.inkSoft, marginTop: 6 },
  hint: { fontFamily: pixelFontRegular, fontSize: 14, lineHeight: 18, color: px.ink, marginTop: 8 },
  btn: { fontFamily: pixelFont, fontSize: 15, color: '#FFFFFF', textAlign: 'center' },
  got: { marginTop: 8, padding: 8, backgroundColor: '#FFF1C9', borderWidth: 2, borderColor: px.gold }, gotTitle: { fontFamily: pixelFont, fontSize: 15, color: px.ink }, gotLoot: { fontFamily: pixelFont, fontSize: 18, color: '#2F8A4A', marginTop: 2 },
  eyebrow: { fontFamily: pixelFont, fontSize: 13, color: px.inkSoft, marginBottom: 4 },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }, levelTitle: { fontFamily: pixelFont, fontSize: 15, color: px.ink },
});
