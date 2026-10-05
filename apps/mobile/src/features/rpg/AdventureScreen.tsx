import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PixelBox } from '../../components/PixelBox';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { PlantSprite } from '../dex/PlantSprite';
import { useGame } from '../game/GameProvider';
import type { AvatarId } from '../world/PlayerAvatar';
import { act as battleAct, newBattle, type Act } from './battle';
import { KIT_LABEL, KIT_OF, kitOptions, rightKit, type Kit } from './befriend';
import { ActionButton, DPad, useKeyboard } from './Controls';
import { BLIGHT_NEEDED, REGIONS, REGION_ORDER, rollEncounter, shouldEncounter } from './encounter';
import { DELTA, MAPS, entityAt, exitAt, tileAt, walkable, type Entity } from './maps';
import { BattleView, BefriendView, Btn, DialogueBox, PartyMenu, StarterView, type BattleUi, type BefriendState } from './Overlays';
import { START_POS, applyBattle, befriend, blackout, blightLeft, chooseStarter, healAll, ownedSet, setParty } from './state';
import { fighterOf, foeOf, speciesOf } from './stats';
import { STEP_MS, WorldView } from './WorldView';
import type { Dir, RegionId, RpgState } from './types';

type Dialogue = { name: string; lines: string[]; i: number; then?: () => void };
type Ctx = { region: RegionId | null; trainerId?: string; bossRegion?: RegionId };
type Ui =
  | { k: 'explore' } | { k: 'dialogue'; d: Dialogue } | { k: 'starter' } | { k: 'menu' }
  | { k: 'befriend'; st: BefriendState } | { k: 'battle'; ui: BattleUi; ctx: Ctx } | { k: 'finale' };

const DIR_NAME: Record<RegionId, string> = { prairie: 'south', timbers: 'north', creek: 'east', town: 'west' };
const nextRegion = (r: RpgState) => REGION_ORDER.find((id) => !r.restored.includes(id));

function elderLines(r: RpgState): string[] {
  if (r.finished) return ['Greenwood is saved.', 'Thank you, ranger.'];
  const n = nextRegion(r)!;
  return [`Next: ${REGIONS[n].title}.`, `Take the ${DIR_NAME[n]} gate.`, 'Befriend natives. Clear Blight.'];
}

export function AdventureScreen({ accent, avatarId }: { accent: string; avatarId: AvatarId }) {
  const { rpg, setRpg } = useGame();
  const rpgRef = useRef(rpg);
  useEffect(() => { rpgRef.current = rpg; });

  const [view, setView] = useState({ map: START_POS.map, x: START_POS.x, y: START_POS.y, dir: 'down' as Dir, moving: false, snap: 'init' });
  const [ui, setUi] = useState<Ui>({ k: 'explore' });
  const uiRef = useRef<Ui>(ui);
  useEffect(() => { uiRef.current = ui; });
  const posRef = useRef({ ...START_POS });
  const lock = useRef(false);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sinceEnc = useRef(0);
  const synced = useRef(false);
  const snapN = useRef(0);

  const commitPos = useCallback(() => { const p = { ...posRef.current }; setRpg((s) => ({ ...s, pos: p })); }, [setRpg]);
  const teleport = useCallback((map: string, x: number, y: number, dir: Dir) => {
    posRef.current = { map, x, y, dir };
    snapN.current += 1;
    setView({ map, x, y, dir, moving: false, snap: `${map}:${snapN.current}` });
    commitPos();
  }, [commitPos]);

  // Pick up a saved game (it loads asynchronously) or open the intro for a new one.
  useEffect(() => {
    if (synced.current) return;
    if (rpg.started) { synced.current = true; const p = rpg.pos; teleport(p.map, p.x, p.y, p.dir); }
    else if (uiRef.current.k === 'explore') setUi({ k: 'starter' });
  }, [rpg.started, rpg.pos, teleport]);

  const say = useCallback((name: string, lines: string[], then?: () => void) => setUi({ k: 'dialogue', d: { name, lines, i: 0, then } }), []);
  const nextLine = () => {
    if (ui.k !== 'dialogue') return;
    const d = ui.d;
    if (d.i + 1 < d.lines.length) setUi({ k: 'dialogue', d: { ...d, i: d.i + 1 } });
    else { setUi({ k: 'explore' }); d.then?.(); }
  };

  // ---- battles
  const startBattle = useCallback((foes: { speciesId: string; level: number }[], opts: { boss?: boolean; friendly?: boolean }, ctx: Ctx, region: string) => {
    const r = rpgRef.current;
    const allies = r.party.map((u) => r.roster.find((c) => c.uid === u)!).filter(Boolean).map((c) => fighterOf(c));
    if (!allies.some((a) => a.hp > 0)) { say('You', ['Your plants are tired.', 'Rest at the greenhouse.']); return; }
    const b = newBattle(allies, foes.map((f, i) => foeOf(f.speciesId, f.level, !!opts.boss, `foe${i}`)), r.seeds, opts);
    setUi({ k: 'battle', ctx, ui: { b, switching: false, region, canRun: !opts.boss && !opts.friendly } });
  }, [say]);

  const onBattleAct = (a: Act) => {
    if (ui.k !== 'battle') return;
    const b = battleAct(ui.ui.b, a, Math.random);
    const over = b.phase === 'won' || b.phase === 'lost';
    const reward = over ? applyBattle(rpgRef.current, b, ui.ctx, Date.now()) : undefined;
    if (reward) setRpg(() => reward.state); // saved immediately so closing the app on the result screen loses nothing
    setUi({ k: 'battle', ctx: ui.ctx, ui: { ...ui.ui, b, reward, switching: false } });
  };
  const endBattle = (ran = false) => {
    if (ui.k !== 'battle') return;
    const { b, reward } = ui.ui;
    if (ran) setRpg(() => applyBattle(rpgRef.current, b, ui.ctx, Date.now()).state); // carries HP and seed packs back
    if (b.phase === 'lost') { setRpg((s) => blackout(s)); teleport(START_POS.map, START_POS.x, START_POS.y, 'down'); setUi({ k: 'explore' }); return; }
    setUi(reward?.finished && !ran ? { k: 'finale' } : { k: 'explore' });
  };

  // ---- befriending
  const onKit = (k: Kit) => {
    if (ui.k !== 'befriend') return;
    const { speciesId, level } = ui.st;
    const name = speciesOf(speciesId).common;
    if (!rightKit(speciesId, k)) { setUi({ k: 'befriend', st: { ...ui.st, result: { ok: false, text: `${name} wilts away. It needed a ${KIT_LABEL[KIT_OF[speciesId]].toLowerCase()} spot.` } } }); return; }
    const r = befriend(rpgRef.current, speciesId, level, Date.now());
    setRpg(() => r.state);
    const text = !r.joined ? `${name} is already your friend. +1 seed pack.` : r.inParty ? `${name} joined your team!` : `${name} joined your collection!`;
    setUi({ k: 'befriend', st: { ...ui.st, result: { ok: true, text } } });
  };

  // ---- walking
  const afterStep = useCallback((mapId: string, x: number, y: number) => {
    const map = MAPS[mapId];
    if (!map.region || tileAt(map, x, y) !== ',') return;
    sinceEnc.current += 1;
    const r = rpgRef.current;
    if (!r.party.some((u) => (r.roster.find((c) => c.uid === u)?.hp ?? 0) > 0)) return;
    if (!shouldEncounter(sinceEnc.current, Math.random)) return;
    sinceEnc.current = 0;
    const region = REGIONS[map.region];
    const enc = rollEncounter(region, ownedSet(r), Math.random);
    if (enc.kind === 'befriend') setUi({ k: 'befriend', st: { speciesId: enc.speciesId, level: enc.level, options: kitOptions(enc.speciesId, Math.random) } });
    else startBattle([{ speciesId: enc.speciesId, level: enc.level }], {}, { region: map.region }, region.title);
  }, [startBattle]);

  const move = useCallback((dir: Dir) => {
    if (uiRef.current.k !== 'explore' || lock.current) return;
    const p = posRef.current, map = MAPS[p.map], [dx, dy] = DELTA[dir];
    const nx = p.x + dx, ny = p.y + dy;
    if (p.dir !== dir) { posRef.current = { ...p, dir }; setView((v) => ({ ...v, dir })); }
    if (!walkable(map, nx, ny) || entityAt(map, nx, ny)) return;
    const ex = exitAt(map, nx, ny);
    if (ex) {
      if (ex.requires && !rpgRef.current.restored.includes(ex.requires)) { say('Path', [`Overgrown with Blight.`, `Restore ${REGIONS[ex.requires].title} first.`]); return; }
      teleport(ex.to, ex.tx, ex.ty, ex.dir);
      return;
    }
    lock.current = true;
    posRef.current = { map: p.map, x: nx, y: ny, dir };
    setView((v) => ({ ...v, x: nx, y: ny, dir, moving: true }));
    if (stopTimer.current) clearTimeout(stopTimer.current);
    stopTimer.current = setTimeout(() => { setView((v) => ({ ...v, moving: false })); commitPos(); }, 260);
    setTimeout(() => { lock.current = false; afterStep(p.map, nx, ny); }, STEP_MS);
  }, [afterStep, commitPos, say, teleport]);

  // ---- talking
  const talk = (e: Entity) => {
    const r = rpgRef.current;
    if (e.role === 'elder') return say(e.name, elderLines(r));
    if (e.kind === 'npc') return say(e.name, e.lines);
    if (e.kind === 'trainer') {
      if (r.trainers.includes(e.id)) return say(e.name, ['Good match!']);
      return say(e.name, e.lines, () => startBattle(e.party!, { friendly: true }, { region: e.region ?? null, trainerId: e.id }, `${e.name}`));
    }
    const reg = e.region!;
    if (r.restored.includes(reg)) return say(e.name, ['Thank you!']);
    const left = blightLeft(r, reg);
    if (left > 0) return say(e.name, ['Too strong yet.', `Clear ${left} more Blight (${r.blight[reg] ?? 0}/${BLIGHT_NEEDED}).`]);
    return say(e.name, e.lines, () => startBattle(e.party!, { boss: true }, { region: reg, bossRegion: reg }, REGIONS[reg].title));
  };
  const interact = useCallback(() => {
    if (uiRef.current.k === 'dialogue') return nextLine();
    if (uiRef.current.k !== 'explore') return;
    const p = posRef.current, map = MAPS[p.map], [dx, dy] = DELTA[p.dir];
    const tx = p.x + dx, ty = p.y + dy, e = entityAt(map, tx, ty), t = tileAt(map, tx, ty);
    if (e) talk(e);
    else if (t === 'S') say('Sign', ['Seedhaven.', 'Blight spreads. Restore four habitats.']);
    else if (t === 'D') { setRpg((s) => healAll(s)); say('Greenhouse', ['Your plants rest.', 'All healed.']); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui]);

  useKeyboard({ move, act: interact, menu: () => setUi((u) => (u.k === 'explore' ? { k: 'menu' } : u.k === 'menu' ? { k: 'explore' } : u)) });

  const map = MAPS[view.map];
  const region = map.region;
  const savedHere = region && rpg.restored.includes(region) ? REGIONS[region].guardian : undefined;
  const alive = rpg.party.filter((u) => (rpg.roster.find((c) => c.uid === u)?.hp ?? 0) > 0).length;

  return (
    <View style={styles.root}>
      <WorldView map={map} x={view.x} y={view.y} dir={view.dir} moving={view.moving} snapKey={view.snap} avatarId={avatarId} savedGuardian={savedHere} defeated={new Set(rpg.trainers)} />

      <View style={styles.hud} pointerEvents="box-none">
        <PixelBox t={2} depth={1} padding={4} fill={px.cream}>
          <Text style={styles.hudTitle}>{map.name}</Text>
          {region && <Text style={styles.hudSub}>{rpg.restored.includes(region) ? 'RESTORED' : `BLIGHT ${Math.min(rpg.blight[region] ?? 0, BLIGHT_NEEDED)}/${BLIGHT_NEEDED}`}</Text>}
          <Text style={styles.hudSub}>TEAM {alive}/{rpg.party.length} · SEEDS {rpg.seeds}</Text>
        </PixelBox>
        <Btn label="MENU" onPress={() => setUi((u) => (u.k === 'explore' ? { k: 'menu' } : u))} fill={px.creamDeep} color={px.ink} />
      </View>

      {ui.k === 'explore' && (
        <View style={styles.controls} pointerEvents="box-none">
          <DPad onMove={move} />
          <ActionButton label="A" onPress={interact} fill={accent} />
        </View>
      )}
      {ui.k === 'dialogue' && <View style={styles.dialogue}><DialogueBox name={ui.d.name} line={ui.d.lines[ui.d.i]} last={ui.d.i === ui.d.lines.length - 1} onNext={nextLine} /></View>}
      {ui.k === 'starter' && <StarterView accent={accent} onPick={(id) => { setRpg((s) => chooseStarter(s, id)); synced.current = true; teleport(START_POS.map, START_POS.x, START_POS.y, 'down'); say('Elder Moss', ['Blight is choking Greenwood.', 'Befriend natives. Push Blight back.', ...elderLines({ ...rpgRef.current, started: true, restored: [], finished: false }).slice(0, 2)]); }} />}
      {ui.k === 'befriend' && <BefriendView st={ui.st} accent={accent} onChoose={onKit} onClose={() => setUi({ k: 'explore' })} />}
      {ui.k === 'battle' && <BattleView ui={ui.ui} accent={accent} onAct={onBattleAct} onSwitchOpen={(o) => setUi({ k: 'battle', ctx: ui.ctx, ui: { ...ui.ui, switching: o } })} onRun={() => endBattle(true)} onEnd={() => endBattle(false)} />}
      {ui.k === 'menu' && <PartyMenu rpg={rpg} accent={accent} onToggle={(uid) => setRpg((s) => setParty(s, s.party.includes(uid) ? s.party.filter((x) => x !== uid) : [...s.party, uid]))} onClose={() => setUi({ k: 'explore' })} />}
      {ui.k === 'finale' && (
        <View style={styles.scrim}>
          <PixelBox padding={10}>
            <Text style={styles.finale}>Greenwood is saved!</Text>
            <View style={styles.row}>{REGION_ORDER.map((id) => <PlantSprite key={id} species={speciesOf(REGIONS[id].guardian)} size={56} />)}</View>
            <Text style={styles.hudSub}>{rpg.saved.map((id) => speciesOf(id).common).join(' · ')}</Text>
            <View style={{ marginTop: 8 }}><Btn label="KEEP EXPLORING" onPress={() => setUi({ k: 'explore' })} fill={accent} /></View>
          </PixelBox>
        </View>
      )}
      <Pressable accessibilityLabel="Rest" style={styles.hidden} onPress={() => setRpg((s) => healAll(s))} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, marginTop: 6, marginBottom: 6, overflow: 'hidden' },
  hud: { position: 'absolute', top: 4, left: 4, right: 4, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  hudTitle: { fontFamily: pixelFont, fontSize: 13, color: px.ink }, hudSub: { fontFamily: pixelFontRegular, fontSize: 10, letterSpacing: 0.5, color: px.inkSoft, textAlign: 'center' },
  controls: { position: 'absolute', left: 6, right: 6, bottom: 6, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  dialogue: { position: 'absolute', left: 6, right: 6, bottom: 6 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(14,27,19,0.8)', justifyContent: 'center', padding: 6, zIndex: 10 },
  finale: { fontFamily: pixelFont, fontSize: 20, color: px.ink, textAlign: 'center', marginBottom: 8 }, row: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 6 },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
});
