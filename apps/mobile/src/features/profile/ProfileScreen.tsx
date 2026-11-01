import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PixelBar } from '../../components/PixelBar';
import { PixelBox } from '../../components/PixelBox';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { useGame } from '../game/GameProvider';
import { ME } from '../game/territory';
import { FieldCode } from '../scan/FieldCode';
import { saveText } from '../scan/saveFile';
import { pickTextFile } from '../scan/openFile';
import type { AvatarId } from '../world/PlayerAvatar';
import { AvatarPicker } from './AvatarPicker';
import { RewardsCard } from './Rewards';

function Btn({ label, onPress, fill, color = '#FFFFFF' }: { label: string; onPress: () => void; fill: string; color?: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}><PixelBox t={2} depth={1} padding={5} fill={fill}><Text style={[styles.btn, { color }]}>{label}</Text></PixelBox></Pressable>;
}

export function ProfileScreen({ accent, avatarId, onPickAvatar }: { accent: string; avatarId: AvatarId; onPickAvatar: (id: AvatarId) => void }) {
  const { loggedCount, total, journal, accuracy, verifiedCount, streak, badges, held, privacy, setPrivacy, exportCsv, rpg, exportBackup, importBackup } = useGame();
  const [msg, setMsg] = useState('');
  const earned = badges.filter((b) => b.earned).length;
  const doBackup = async () => { try { await saveText('plantdex-progress.json', exportBackup(), 'application/json'); setMsg('Backup saved. Keep the file safe.'); } catch { setMsg('Backup was cancelled.'); } };
  const doRestore = async () => { try { const t = await pickTextFile(); if (!t) { setMsg('No file chosen.'); return; } setMsg(importBackup(t).message); } catch (error) { setMsg(error instanceof Error ? error.message : 'Could not read that backup.'); } };
  const doExport = async () => { try { await saveText('plantdex-observations.csv', exportCsv()); setMsg(`Exported ${journal.length} observations.`); } catch { setMsg('Export was cancelled.'); } };
  return <View style={styles.root}>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 10 }}>
      <RewardsCard accent={accent} />
      <PixelBox padding={7} style={styles.gap}><AvatarPicker avatarId={avatarId} onPick={onPickAvatar} /></PixelBox>

      <PixelBox padding={7} style={styles.gap}>
        <Text style={styles.eyebrow}>FIELD RECORD</Text>
        <View style={styles.stats}>
          <Stat n={String(journal.length)} l="OBSERVATIONS" /><Stat n={`${loggedCount}/${total}`} l="SPECIES" /><Stat n={String(streak)} l="DAY STREAK" />
        </View>
        <View style={styles.stats}>
          <Stat n={accuracy === null ? '--' : `${accuracy}%`} l="ACCURACY" /><Stat n={String(verifiedCount)} l="REVIEWED" /><Stat n={`${rpg.saved.length}/4`} l="SPECIES SAVED" /><Stat n={`${held[ME] ?? 0}`} l="CELLS" />
        </View>
      </PixelBox>

      <PixelBox padding={7} style={styles.gap}>
        <Text style={styles.eyebrow}>BADGES · {earned}/{badges.length}</Text>
        <View style={styles.badges}>{badges.map((b) => <View key={b.id} style={styles.badgeWrap}>
          <PixelBox t={2} depth={b.earned ? 1 : 0} padding={4} fill={b.earned ? px.cream : '#2C4A39'} border={b.earned ? px.ink : '#0F1D15'}>
            <Text style={[styles.badgeTitle, !b.earned && { color: '#7FA08A' }]} numberOfLines={2}>{b.title}</Text>
            <Text style={[styles.badgeDesc, !b.earned && { color: '#7FA08A' }]}>{b.desc}</Text>
            <View style={{ marginTop: 3 }}><PixelBar value={b.value / b.goal} color={b.earned ? accent : '#7FA08A'} segments={Math.min(b.goal, 8)} /></View>
            <Text style={[styles.badgeCount, !b.earned && { color: '#7FA08A' }]}>{b.earned ? 'EARNED' : `${b.value}/${b.goal}`}</Text>
          </PixelBox>
        </View>)}</View>
      </PixelBox>

      <PixelBox padding={7} style={styles.gap}>
        <Text style={styles.eyebrow}>DATA AND PRIVACY</Text>
        <Text style={styles.body}>Only a map cell is stored, never GPS. Exports are blurred.</Text>
        <View style={styles.rowBtns}>
          <Btn label={privacy ? 'BLUR LOCATIONS: ON' : 'BLUR LOCATIONS: OFF'} onPress={() => setPrivacy(!privacy)} fill={privacy ? '#3F9A5A' : px.creamDeep} color={privacy ? '#FFFFFF' : px.ink} />
          <Btn label="EXPORT CSV" onPress={doExport} fill={accent} />
        </View>
        {msg ? <Text style={styles.small}>{msg}</Text> : null}
      </PixelBox>

      <PixelBox padding={7} style={styles.gap}>
        <Text style={styles.eyebrow}>BACK UP YOUR PROGRESS</Text>
        <Text style={styles.body}>Your progress lives on this device. To move to another device or browser, save a backup file and restore it there.</Text>
        <View style={styles.rowBtns}>
          <Btn label="SAVE BACKUP" onPress={doBackup} fill={accent} />
          <Btn label="RESTORE" onPress={doRestore} fill={px.creamDeep} color={px.ink} />
        </View>
      </PixelBox>

      <PixelBox padding={7}><Text style={styles.eyebrow}>FIELD CODE</Text><FieldCode /></PixelBox>
    </ScrollView>
  </View>;
}

function Stat({ n, l }: { n: string; l: string }) {
  return <View style={styles.stat}><Text style={styles.statN}>{n}</Text><Text style={styles.statL}>{l}</Text></View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: 8 }, gap: { marginBottom: 6 },
  eyebrow: { fontFamily: pixelFontRegular, fontSize: 14, letterSpacing: 1, color: px.inkSoft, marginBottom: 4 },
  stats: { flexDirection: 'row', marginTop: 4 }, stat: { flex: 1, alignItems: 'center' }, statN: { fontFamily: pixelFont, fontSize: 20, color: px.ink }, statL: { fontFamily: pixelFontRegular, fontSize: 13, letterSpacing: 0.6, color: px.inkSoft, textAlign: 'center' },
  small: { fontFamily: pixelFontRegular, fontSize: 14, lineHeight: 15, color: px.inkSoft, marginTop: 4 }, body: { fontFamily: pixelFontRegular, fontSize: 13, lineHeight: 17, color: px.ink },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, badgeWrap: { width: '31.5%' },
  badgeTitle: { fontFamily: pixelFont, fontSize: 14, color: px.ink, minHeight: 28 }, badgeDesc: { fontFamily: pixelFontRegular, fontSize: 14, lineHeight: 15, color: px.inkSoft, minHeight: 36 }, badgeCount: { fontFamily: pixelFont, fontSize: 14, color: px.ink, marginTop: 2 },
  rowBtns: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }, btn: { fontFamily: pixelFont, fontSize: 14, letterSpacing: 0.5, textAlign: 'center' },
});
