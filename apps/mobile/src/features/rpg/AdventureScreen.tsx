import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { PixelBox } from '../../components/PixelBox';
import { pixelFont, pixelFontRegular, px } from '../../design/pixel';
import { PlantSprite } from '../dex/PlantSprite';
import { useGame } from '../game/GameProvider';
import type { AvatarId } from '../world/PlayerAvatar';
import { act as battleAct, newBattle, type Act } from './battle';
import { KIT_LABEL, KIT_OF, kitOptions, rightKit, type Kit } from './befriend';
import { ActionButton, DPad, useKeyboard } from './Controls';
import { REGIONS, REGION_ORDER, blightNeeded, rollEncounter, shouldEncounter } from './encounter';
import { itemName } from './items';
import { WALKABLE, DELTA, MAPS, type GameMap, type Pickup, OBSTACLE, OBSTACLE_NAME, entityAt, exitAt, interactAt, pickupAt, spotter, tileAt, visibleEntities, tileKey, walkable, type Scene } from './maps';
import { decodeDuel } from './duel';
import { trackEvent } from '../../lib/analytics';
import { rng, seedOf } from './rng';
import { checklist, guide } from './objective';
import { DOT, MiniMap, type Dot } from './MiniMap';
import { makeSpawns, stepSpawns, type Spawn } from './spawns';
import { QUESTS } from './quests';
import { Scrim, BattleView, BefriendView, Btn, ChoiceBox, DialogueBox, MenuView, ShopView, StarterView, TitleCard, type BattleUi, type BefriendState, type MenuTab } from './Overlays';
import { claimChallenge, craftAtCamp, fieldbook, recordTrailStep, trailRank } from './fieldbook';
import { advance, afterBattle, choose, evalCond, newRun, type BattleCmd, type Cmd, type Run } from './script';
import { START_POS, applyBattle, befriend, blackout, chooseStarter, giveItem, openTile, ownedSet, setFlag, setParty, spendDew } from './state';
import { LORE, PROLOGUE } from './story';
import { fighterOf, foeOf, speciesOf, typeOf } from './stats';
import { STEP_MS, WorldView, type Pop } from './WorldView';
import type { Dir, RegionId, RpgState } from './types';

type Ctx = { region: RegionId | null; trainerId?: string };
type Ui =
  | { k: 'explore' } | { k: 'say'; who: string; text: string } | { k: 'choice'; who?: string; prompt: string; options: string[] }
  | { k: 'shop'; stock: { item: string; price: number }[] } | { k: 'title'; text: string; sub?: string }
  | { k: 'starter' } | { k: 'menu'; tab: MenuTab } | { k: 'befriend'; st: BefriendState }
  | { k: 'battle'; ui: BattleUi; ctx: Ctx; cmd?: BattleCmd } | { k: 'end' } | { k: 'map' };

const sceneOf = (scenes: Scene[], s: RpgState) => scenes.find((x) => evalCond(x.when, s));
const SPAWN_TTL = 5 * 60 * 1000;
type Npc = Record<string, { x: number; y: number }>;
/** The map with wandering people at their current spots. */
const withNpcs = (m: GameMap, o: Npc): GameMap => (Object.keys(o).length ? { ...m, entities: m.entities.map((e) => (o[e.id] ? { ...e, ...o[e.id] } : e)) } : m);
const STEPS4: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const SEARCHABLE: Record<string, string> = { B: 'bush', Y: 'hay bale', L: 'log' };
const objective = (s: RpgState) => QUESTS.vault.objectives.find((o) => evalCond(o.when, s))?.text ?? '';

export function AdventureScreen({ accent, avatarId, scale = 1, controls = true }: { accent: string; avatarId: AvatarId; scale?: number; controls?: boolean }) {
  const { rpg, rpgReady, setRpg } = useGame();
  const [stageHeight, setStageHeight] = useState(700);
  const [hudHeight, setHudHeight] = useState(100);
  const controlSize = stageHeight < 540 ? 44 : 48;
  const controlHeight = controls ? controlSize * 3 + 14 : 24;
  const sref = useRef<RpgState>(rpg);
  const runRef = useRef<Run | null>(null);
  const posRef = useRef({ ...START_POS });
  const lock = useRef(false);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sinceEnc = useRef(0);
  const synced = useRef(false);
  const snapN = useRef(0);
  const endShown = useRef(false);
  const api = useRef<Record<string, (...a: never[]) => unknown>>({});
  const uiRef = useRef<Ui>({ k: 'explore' });
  const spawnCache = useRef<Record<string, { t: number; list: Spawn[] }>>({});
  const pendingSpawn = useRef<Spawn | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [spawns, setSpawns] = useState<Spawn[]>([]);
  const spawnsRef = useRef<Spawn[]>([]);
  const calm = useRef(0);
  const nextEvent = useRef(Date.now() + 30000);
  const [bonus, setBonus] = useState<Pickup[]>([]);
  const bonusRef = useRef<Pickup[]>([]);
  const [toast, setToast] = useState('');
  const [alert, setAlert] = useState<string | null>(null);
  const npcRef = useRef<Npc>({});
  const [npcPos, setNpcPos] = useState<Npc>({});
  const live = (id: string) => withNpcs(MAPS[id], npcRef.current);
  const [pops, setPops] = useState<Pop[]>([]);
  const popSeq = useRef(0);
  const addPop = (x: number, y: number, kind: Pop['kind'], text?: string, color?: string) => {
    const id = ++popSeq.current;
    setPops((l) => [...l.slice(-8), { id, x, y, kind, text, color }]);
    setTimeout(() => setPops((l) => l.filter((q) => q.id !== id)), 1000);
  };

  const [view, setView] = useState({ map: START_POS.map, x: START_POS.x, y: START_POS.y, dir: 'down' as Dir, moving: false, snap: 'init' });
  const [ui, setUiRaw] = useState<Ui>({ k: 'explore' });
  const setUi = useCallback((u: Ui) => { uiRef.current = u; setUiRaw(u); }, []);
  useEffect(() => { sref.current = rpg; });
  useEffect(() => { spawnsRef.current = spawns; bonusRef.current = bonus; });

  const commit = (fn: (s: RpgState) => RpgState) => { const next = fn(sref.current); sref.current = next; setRpg(() => next); };
  const showToast = (text: string) => { setToast(text); if (toastTimer.current) clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 2400); };
  const loadSpawns = (mapId: string) => {
    const m = MAPS[mapId], now = Date.now();
    if (!m.region || m.indoor) { setSpawns([]); return; }
    let c = spawnCache.current[mapId];
    if (!c || now - c.t > SPAWN_TTL) { c = { t: now, list: makeSpawns(m, REGIONS[m.region], ownedSet(sref.current), Math.floor(now / SPAWN_TTL), sref.current.restored.includes(m.region) ? { natives: 12, blight: 0 } : undefined) }; spawnCache.current[mapId] = c; }
    setSpawns([...c.list]);
  };
  const removeSpawn = (mapId: string, id: string) => {
    const c = spawnCache.current[mapId];
    if (c) c.list = c.list.filter((x) => x.id !== id);
    setSpawns((l) => l.filter((x) => x.id !== id));
  };
  const spawnAt = (mapId: string, x: number, y: number) => (posRef.current.map === mapId ? spawns : []).find((sp) => sp.x === x && sp.y === y);
  const commitPos = () => { const p = { ...posRef.current }; commit((s) => ({ ...s, pos: p })); };

  // ------------------------------------------------------------ scripts
  const teleport = (map: string, x: number, y: number, dir: Dir) => {
    posRef.current = { map, x, y, dir };
    snapN.current += 1;
    setView({ map, x, y, dir, moving: false, snap: `${map}:${snapN.current}` });
    loadSpawns(map);
    setBonus([]);
    npcRef.current = {}; setNpcPos({});
    nextEvent.current = Date.now() + 25000;
    commitPos();
  };
  const startScript = (script: Cmd[], ctxKey?: string) => { if (!script.length) return; runRef.current = newRun(script, ctxKey); pump(); };
  const enterMap = (mapId: string) => {
    for (const oe of MAPS[mapId].onEnter) {
      const key = `enter:${oe.id}`;
      if (sref.current.flags[key] || !evalCond(oe.when, sref.current) || !oe.run.length) continue;
      commit((s) => setFlag(s, key));
      startScript(oe.run);
      return;
    }
    const m = MAPS[mapId];
    if (m.region && !m.indoor && !sref.current.flags.tip_rings) {
      commit((s) => setFlag(s, 'tip_rings'));
      startScript([{ c: 'say', who: 'Pip', text: 'See the rings? Green means a native plant: befriend it.' }, { c: 'say', who: 'Pip', text: 'Red means Blight. It hunts you, so fight or run. Natives are shy.' }]);
    }
  };
  const afterRun = () => {
    if (sref.current.finished && !endShown.current) { endShown.current = true; setUi({ k: 'end' }); }
  };
  const beginBattle = (cmd: BattleCmd) => {
    const r = sref.current;
    const allies = r.party.map((u) => r.roster.find((c) => c.uid === u)!).filter(Boolean).map((c) => fighterOf(c));
    if (!allies.some((a) => a.hp > 0)) { runRef.current = null; setUi({ k: 'say', who: '', text: 'Your plants are too tired. Rest at the greenhouse.' }); return; }
    const foes = cmd.foes.map((f, i) => foeOf(f.speciesId, f.level, cmd.boss ? (i === 0 ? 'boss' : 'elite') : 'normal', `foe${i}`, r.difficulty));
    const b = newBattle(allies, foes, r.seeds, { boss: cmd.boss, friendly: cmd.friendly, nectar: r.items.nectar ?? 0 });
    setUi({ k: 'battle', cmd, ctx: { region: cmd.region ?? null, trainerId: cmd.trainerId }, ui: { b, switching: false, region: cmd.name, canRun: false, recommended: cmd.boss ? Math.max(...cmd.foes.map((f) => f.level)) : undefined } });
  };
  /** Runs the current script until the player has to see or decide something. */
  function pump() {
    for (let i = 0; i < 60; i++) {
      const run = runRef.current;
      if (!run) { setUi({ k: 'explore' }); return; }
      const r = advance(run, sref.current);
      runRef.current = r.run;
      if (r.s !== sref.current) commit(() => r.s);
      const st = r.step;
      if (st.t === 'done') { runRef.current = null; setUi({ k: 'explore' }); afterRun(); return; }
      if (st.t === 'say') { setUi({ k: 'say', who: st.who, text: st.text }); return; }
      if (st.t === 'choice') { setUi({ k: 'choice', who: st.who, prompt: st.prompt, options: st.options }); return; }
      if (st.t === 'shop') { setUi({ k: 'shop', stock: st.stock }); return; }
      if (st.t === 'title') { setUi({ k: 'title', text: st.text, sub: st.sub }); return; }
      if (st.t === 'battle') { beginBattle(st.cmd); return; }
      if (st.t === 'warp') teleport(st.map, st.x, st.y, st.dir);
    }
  }

  // ------------------------------------------------------------ battles
  const onBattleAct = (a: Act) => {
    if (ui.k !== 'battle') return;
    const b = battleAct(ui.ui.b, a, Math.random);
    const over = b.phase === 'won' || b.phase === 'lost';
    const reward = over ? applyBattle(sref.current, b, ui.ctx, Date.now()) : undefined;
    if (reward) commit(() => reward.state); // saved immediately so quitting on the result screen loses nothing
    setUi({ k: 'battle', ctx: ui.ctx, cmd: ui.cmd, ui: { ...ui.ui, b, reward, switching: false } });
  };
  const endBattle = (ran = false) => {
    if (ui.k !== 'battle') return;
    const { b } = ui.ui;
    const sp = pendingSpawn.current;
    if (sp && b.phase === 'won') removeSpawn(posRef.current.map, sp.id);
    if (sp && ran) {
      // a fled-from Blight slinks back home, so running actually buys you room
      const home = (l: Spawn[]) => l.map((q) => (q.id === sp.id ? { ...q, x: q.hx, y: q.hy } : q));
      spawnsRef.current = home(spawnsRef.current);
      const c = spawnCache.current[posRef.current.map]; if (c) c.list = home(c.list);
      setSpawns(spawnsRef.current);
    }
    pendingSpawn.current = null;
    calm.current = Date.now() + 8000;
    if (ran) commit((s) => applyBattle(s, b, ui.ctx, Date.now()).state);
    const scripted = ui.cmd && runRef.current;
    if (b.phase === 'lost' && !b.friendly) { commit((s) => blackout(s)); runRef.current = null; teleport(START_POS.map, START_POS.x, START_POS.y, 'down'); startScript([{ c: 'say', who: 'Pip', text: 'Your team was overwhelmed! I carried you home.' }, { c: 'say', who: 'Pip', text: 'They are healed. Train up and try again!' }]); return; }
    if (scripted) { runRef.current = afterBattle(runRef.current as Run, b.phase === 'won'); pump(); return; }
    setUi({ k: 'explore' });
  };

  // ------------------------------------------------------------ befriending
  const onKit = (k: Kit) => {
    if (ui.k !== 'befriend') return;
    const { speciesId, level } = ui.st;
    if (pendingSpawn.current) { removeSpawn(posRef.current.map, pendingSpawn.current.id); pendingSpawn.current = null; }
    const name = speciesOf(speciesId).common;
    if (!rightKit(speciesId, k)) { setUi({ k: 'befriend', st: { ...ui.st, result: { ok: false, text: `${name} wilts away. It needed a ${KIT_LABEL[KIT_OF[speciesId]].toLowerCase()} spot.` } } }); return; }
    const r = befriend(sref.current, speciesId, level, Date.now());
    commit(() => r.state);
    const text = !r.joined ? `${name} is already your friend. +1 seed pack.` : r.inParty ? `${name} joined your team!` : `${name} joined your collection!`;
    setUi({ k: 'befriend', st: { ...ui.st, result: { ok: true, text } } });
  };

  // ------------------------------------------------------------ walking
  const collect = (pk: Pickup, dynamic = false) => {
    if (!dynamic) commit((s) => openTile(s, `pk:${pk.id}`));
    if (pk.kind === 'dew') { commit((s) => ({ ...s, dew: s.dew + (pk.n ?? 20) })); addPop(pk.x, pk.y, 'text', `+${pk.n ?? 20} DEW`, '#9FE3FF'); }
    else if (pk.kind === 'seed') { commit((s) => giveItem(s, 'seed')); addPop(pk.x, pk.y, 'text', '+1 SEED PACK', '#FFE066'); }
    else if (pk.kind === 'nectar') { commit((s) => giveItem(s, 'nectar')); addPop(pk.x, pk.y, 'text', '+1 NECTAR', '#FF9FC4'); }
    else if (pk.kind === 'lore' && pk.note) {
      commit((s) => setFlag(s, `note${pk.note}`));
      startScript([{ c: 'say', who: 'Torn journal page', text: (LORE[pk.note] ?? [''])[0] }, ...(LORE[pk.note] ?? []).slice(1).map((text) => ({ c: 'say' as const, who: 'Torn journal page', text }))]);
    }
  };
  const afterStep = (mapId: string, x: number, y: number) => {
    const surveyed = recordTrailStep(sref.current, mapId, x, y);
    if (surveyed !== sref.current) { commit(() => surveyed); addPop(x, y, 'text', 'TRAIL SURVEYED', '#FFF3D2'); }
    const map = live(mapId), r = sref.current;
    if (map.tiles[y]?.[x] === ',') addPop(x, y, 'rustle');
    const pk = pickupAt(map, x, y);
    if (pk && !r.opened.includes(`pk:${pk.id}`)) collect(pk);
    const bp = bonusRef.current.find((q) => q.x === x && q.y === y);
    if (bp) { setBonus((l) => l.filter((q) => q.id !== bp.id)); collect(bp, true); }
    for (const t of map.triggers) {
      const key = `trg:${t.id}`;
      if (t.x === x && t.y === y && !r.flags[key] && evalCond(t.when, r)) { commit((s) => setFlag(s, key)); startScript(t.run); return; }
    }
    const seer = spotter(map, x, y, new Set(r.opened), (c) => evalCond(c, r), (id) => !!r.flags[`tr:${id}`]);
    const seen = seer && sceneOf(seer.scenes, r);
    if (seer && seen) {
      lock.current = true; calm.current = Date.now() + 5000; setAlert(seer.id);
      setTimeout(() => { setAlert(null); lock.current = false; startScript(seen.run); }, 700);
      return;
    }
    if (!map.region || tileAt(map, x, y, new Set(r.opened)) !== ',') return;
    sinceEnc.current += 1;
    if (!r.party.some((u) => (r.roster.find((c) => c.uid === u)?.hp ?? 0) > 0)) return;
    if (!shouldEncounter(sinceEnc.current, Math.random)) return;
    sinceEnc.current = 0;
    const region = REGIONS[map.region];
    const enc = rollEncounter(region, ownedSet(r), Math.random);
    if (enc.kind === 'befriend') setUi({ k: 'befriend', st: { speciesId: enc.speciesId, level: enc.level, options: kitOptions(enc.speciesId, Math.random) } });
    else beginBattle({ c: 'battle', name: region.title, foes: [{ speciesId: enc.speciesId, level: enc.level }], region: map.region });
    if (uiRef.current.k === 'battle') setUi({ ...(uiRef.current as Extract<Ui, { k: 'battle' }>), cmd: undefined, ui: { ...(uiRef.current as Extract<Ui, { k: 'battle' }>).ui, canRun: true } });
  };

  const move = (dir: Dir) => {
    if (uiRef.current.k !== 'explore' || lock.current) return;
    const p = posRef.current, map = live(p.map), [dx, dy] = DELTA[dir], r = sref.current, opened = new Set(r.opened);
    const nx = p.x + dx, ny = p.y + dy;
    if (p.dir !== dir) { posRef.current = { ...p, dir }; setView((v) => ({ ...v, dir })); }
    if (tileAt(map, nx, ny, opened) === 'J') {
      const ly = ny + 1;
      if (dir !== 'down' || !walkable(map, nx, ly, opened) || entityAt(map, nx, ly, (c) => evalCond(c, r)) || spawnAt(p.map, nx, ly)) return;
      lock.current = true;
      posRef.current = { map: p.map, x: nx, y: ly, dir };
      setView((v) => ({ ...v, x: nx, y: ly, dir, moving: true }));
      if (stopTimer.current) clearTimeout(stopTimer.current);
      stopTimer.current = setTimeout(() => { setView((v) => ({ ...v, moving: false })); commitPos(); }, 320);
      setTimeout(() => { lock.current = false; afterStep(p.map, nx, ly); }, STEP_MS * 2);
      return;
    }
    if (!walkable(map, nx, ny, opened) || entityAt(map, nx, ny, (c) => evalCond(c, r)) || spawnAt(p.map, nx, ny)) return;
    const ex = exitAt(map, nx, ny);
    if (ex) {
      if (ex.when && !evalCond(ex.when, r)) { startScript(ex.deny ?? []); return; }
      teleport(ex.to, ex.tx, ex.ty, ex.dir);
      enterMap(ex.to);
      return;
    }
    lock.current = true;
    posRef.current = { map: p.map, x: nx, y: ny, dir };
    setView((v) => ({ ...v, x: nx, y: ny, dir, moving: true }));
    if (stopTimer.current) clearTimeout(stopTimer.current);
    stopTimer.current = setTimeout(() => { setView((v) => ({ ...v, moving: false })); commitPos(); }, 260);
    setTimeout(() => { lock.current = false; afterStep(p.map, nx, ny); }, STEP_MS);
  };

  // ------------------------------------------------------------ interacting
  const clearObstacle = (mapId: string, x: number, y: number, ch: string) => {
    const map = MAPS[mapId], r = sref.current, need = OBSTACLE[ch];
    const helper = r.roster.find((c) => typeOf(c.speciesId) === need);
    if (!helper) { startScript([{ c: 'say', who: '', text: `A ${need} plant could clear this ${OBSTACLE_NAME[ch]}.` }]); return; }
    const cluster: string[] = [], seen = new Set<string>(), q: [number, number][] = [[x, y]];
    while (q.length) {
      const [cx, cy] = q.shift() as [number, number], key = tileKey(mapId, cx, cy);
      if (seen.has(key) || map.tiles[cy]?.[cx] !== ch || r.opened.includes(key)) continue;
      seen.add(key); cluster.push(key);
      Object.values(DELTA).forEach(([ddx, ddy]) => q.push([cx + ddx, cy + ddy]));
    }
    commit((s) => cluster.reduce((acc, k) => openTile(acc, k), s));
    startScript([{ c: 'say', who: '', text: `${speciesOf(helper.speciesId).common} clears the ${OBSTACLE_NAME[ch]}!` }]);
  };

  /** Bushes, hay and logs can hide things. Each spot can be searched once a day; what is inside is fixed by the day. */
  const searchSpot = (mapId: string, x: number, y: number, ch: string) => {
    const day = new Date().toISOString().slice(0, 10), key = `srch:${mapId}:${x},${y}:${day}`;
    if (sref.current.opened.includes(key)) { startScript([{ c: 'say', who: '', text: `Nothing more in this ${SEARCHABLE[ch]} today.` }]); return; }
    commit((s) => ({ ...openTile(s, key), opened: [...openTile(s, key).opened.filter((k) => !k.startsWith('srch:') || k.endsWith(day))] }));
    const roll = rng(seedOf(key))();
    if (roll < 0.35) { const n = 10 + Math.floor(roll * 40); commit((s) => ({ ...s, dew: s.dew + n })); addPop(x, y, 'text', `FOUND ${n} DEW`, '#9FE3FF'); }
    else if (roll < 0.47) { commit((s) => giveItem(s, 'seed')); addPop(x, y, 'text', 'FOUND A SEED PACK', '#FFE066'); }
    else if (roll < 0.52) { commit((s) => giveItem(s, 'nectar')); addPop(x, y, 'text', 'RARE! NECTAR', '#FF9FC4'); }
    else addPop(x, y, 'text', 'JUST LEAVES', '#E8F3EA');
  };
  const interact = () => {
    const u = uiRef.current;
    if (u.k === 'say') return pump();
    if (u.k !== 'explore') return;
    const p = posRef.current, map = live(p.map), [dx, dy] = DELTA[p.dir], r = sref.current;
    const tx = p.x + dx, ty = p.y + dy, opened = new Set(r.opened);
    const e = entityAt(map, tx, ty, (c) => evalCond(c, r));
    if (e) { const sc = sceneOf(e.scenes, r); if (sc) startScript(sc.run); return; }
    const sp = spawnAt(p.map, tx, ty);
    if (sp && map.region) {
      pendingSpawn.current = sp;
      if (sp.kind === 'native') setUi({ k: 'befriend', st: { speciesId: sp.speciesId, level: sp.level, options: kitOptions(sp.speciesId, Math.random) } });
      else {
        beginBattle({ c: 'battle', name: REGIONS[map.region].title, foes: [{ speciesId: sp.speciesId, level: sp.level }], region: map.region });
        const cur = uiRef.current;
        if (cur.k === 'battle') setUi({ ...cur, cmd: undefined, ui: { ...cur.ui, canRun: true } });
      }
      return;
    }
    const it = interactAt(map, tx, ty);
    const ch = tileAt(map, tx, ty, opened);
    if (it) { const sc = sceneOf(it.scenes, r); if (sc) { startScript(sc.run, tileKey(p.map, tx, ty)); return; } }
    if (ch in OBSTACLE) { clearObstacle(p.map, tx, ty, ch); return; }
    if (ch in SEARCHABLE) searchSpot(p.map, tx, ty, ch);
  };

  // a habitat that was just restored loses its Blight right away
  const restoredCount = rpg.restored.length;
  useEffect(() => {
    if (!restoredCount) return;
    delete spawnCache.current[posRef.current.map];
    loadSpawns(posRef.current.map);
  }, [restoredCount]);

  // ------------------------------------------------------------ living world
  /** A random happening near the player: dew shower, Blight surge or a rare visitor. */
  const runEvent = (mapId: string) => {
    const map = live(mapId), r = sref.current, p = posRef.current, reg = REGIONS[map.region as RegionId];
    const taken = new Set([...spawnsRef.current.map((q) => `${q.x},${q.y}`), ...bonusRef.current.map((q) => `${q.x},${q.y}`), `${p.x},${p.y}`]);
    const spots: [number, number][] = [];
    for (let n = 0; n < 60 && spots.length < 6; n++) {
      const x = p.x + Math.round((Math.random() - 0.5) * 12), y = p.y + Math.round((Math.random() - 0.5) * 12);
      if (x < 1 || y < 2 || x >= map.w - 1 || y >= map.h - 2 || !WALKABLE.has(map.tiles[y][x]) || map.tiles[y][x] === 'E' || Math.abs(x - p.x) + Math.abs(y - p.y) < 3 || taken.has(`${x},${y}`) || exitAt(map, x, y)) continue;
      taken.add(`${x},${y}`); spots.push([x, y]);
    }
    if (spots.length < 3) return;
    const roll = Math.random(), tag = Date.now().toString(36);
    const addSpawns = (list: Spawn[]) => { spawnsRef.current = [...spawnsRef.current, ...list]; if (spawnCache.current[mapId]) spawnCache.current[mapId].list = spawnsRef.current; setSpawns(spawnsRef.current); };
    if (roll < 0.4) {
      const next = spots.map(([x, y], i) => ({ id: `ev${tag}${i}`, x, y, kind: 'dew' as const, n: 15 }));
      setBonus((l) => [...l, ...next]); showToast('Dew shower! Grab the drops.');
    } else if (roll < 0.75 && !r.restored.includes(map.region as RegionId)) {
      addSpawns(spots.slice(0, 3).map(([x, y], i) => ({ id: `ev${tag}${i}`, x, y, kind: 'blight' as const, speciesId: reg.blight[Math.floor(Math.random() * reg.blight.length)], level: reg.levels[1] + 1, hx: x, hy: y })));
      showToast('Blight surge! Three are closing in.');
    } else {
      const fresh = reg.natives.filter((id) => !ownedSet(r).has(id)), pool = fresh.length ? fresh : reg.natives;
      const [x, y] = spots[0];
      addSpawns([{ id: `ev${tag}`, x, y, kind: 'native', speciesId: pool[Math.floor(Math.random() * pool.length)], level: reg.levels[1] + 3, hx: x, hy: y, rare: true }]);
      showToast('A rare visitor appeared! Gold ring.');
    }
  };
  const tick = () => {
    if (!rpgReady) return;
    const u = uiRef.current, p = posRef.current, base = MAPS[p.map];
    if (u.k !== 'explore' || base.indoor) return;
    // people stroll around near their spot
    const rs = sref.current, op = new Set(rs.opened);
    const strollers = base.entities.filter((e) => e.wander && evalCond(e.visible, rs));
    if (strollers.length) {
      const cur: Npc = { ...npcRef.current };
      let moved = false;
      for (const e of strollers) {
        if (Math.random() > 0.3) continue;
        const at = cur[e.id] ?? { x: e.x, y: e.y };
        const [dx, dy] = STEPS4[Math.floor(Math.random() * 4)], nx = at.x + dx, ny = at.y + dy;
        const lm = withNpcs(base, cur);
        if (Math.abs(nx - e.x) + Math.abs(ny - e.y) > (e.wander ?? 0) || !walkable(base, nx, ny, op) || (nx === p.x && ny === p.y)) continue;
        if (entityAt(lm, nx, ny, (c) => evalCond(c, rs)) || exitAt(base, nx, ny) || base.triggers.some((t) => t.x === nx && t.y === ny) || spawnsRef.current.some((q) => q.x === nx && q.y === ny)) continue;
        cur[e.id] = { x: nx, y: ny }; moved = true;
      }
      if (moved) { npcRef.current = cur; setNpcPos(cur); }
    }
    const map = live(p.map);
    if (!map.region || !spawnsRef.current.length) return;
    const r = sref.current;
    if (Date.now() > nextEvent.current) { nextEvent.current = Date.now() + 40000 + Math.random() * 40000; runEvent(p.map); }
    const { list, ambusher } = stepSpawns(spawnsRef.current, { map, opened: new Set(r.opened), player: p, blocked: (x, y) => !!entityAt(map, x, y, (c) => evalCond(c, r)) || !!exitAt(map, x, y), r: Math.random }, walkable);
    spawnsRef.current = list;
    if (spawnCache.current[p.map]) spawnCache.current[p.map].list = list;
    setSpawns(list);
    const alive = r.party.some((id) => (r.roster.find((c) => c.uid === id)?.hp ?? 0) > 0);
    if (ambusher && alive && Date.now() > calm.current) {
      calm.current = Date.now() + 6000;
      pendingSpawn.current = ambusher;
      showToast(`${speciesOf(ambusher.speciesId).common} ambushes you!`);
      beginBattle({ c: 'battle', name: REGIONS[map.region].title, foes: [{ speciesId: ambusher.speciesId, level: ambusher.level }], region: map.region });
      const cur = uiRef.current;
      if (cur.k === 'battle') setUi({ ...cur, cmd: undefined, ui: { ...cur.ui, canRun: true } });
    }
  };
  useEffect(() => { api.current.tick = tick as never; });
  useEffect(() => { const t = setInterval(() => (api.current.tick as () => void)?.(), 700); return () => clearInterval(t); }, []);

  // ------------------------------------------------------------ lifecycle
  useEffect(() => {
    api.current = { ...api.current, move, interact } as never;
  });
  const onMove = useCallback((d: Dir) => { if (rpgReady) (api.current.move as (d: Dir) => void)(d); }, [rpgReady]);
  const onAct = useCallback(() => { if (rpgReady) (api.current.interact as () => void)(); }, [rpgReady]);
  const onMenu = useCallback(() => { if (!rpgReady) return; const u = uiRef.current; if (u.k === 'explore') setUi({ k: 'menu', tab: 'TEAM' }); else if (u.k === 'menu') setUi({ k: 'explore' }); }, [rpgReady, setUi]);
  useKeyboard({ move: onMove, act: onAct, menu: onMenu });

  useEffect(() => {
    if (!rpgReady || synced.current) return;
    if (rpg.started) {
      synced.current = true; endShown.current = rpg.finished;
      // Async save hydration is an external subscription; reconcile its UI once.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUi({ k: 'explore' });
      const p = rpg.pos; teleport(p.map, p.x, p.y, p.dir);
      if (!rpg.flags.prologue_done) startScript(PROLOGUE);
    }
    else if (uiRef.current.k === 'explore') setUi({ k: 'starter' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rpgReady, rpg.started, rpg.pos]);

  useEffect(() => {
    if (ui.k !== 'title') return;
    const t = setTimeout(() => pump(), 2600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui]);

  // ------------------------------------------------------------ render
  // Every hook remains above this branch. An empty initial context is not a new
  // game until AsyncStorage has finished loading, so it must never show a starter.
  if (!rpgReady) return <View style={[styles.root, { alignItems: 'center', justifyContent: 'center' }]}><Text style={styles.hudSub}>Loading your save...</Text></View>;
  const map = withNpcs(MAPS[view.map], npcPos);
  const show = (c?: Parameters<typeof evalCond>[0]) => evalCond(c, rpg);
  const alive = rpg.party.filter((u) => (rpg.roster.find((c) => c.uid === u)?.hp ?? 0) > 0).length;
  const quest = rpg.started ? objective(rpg) : '';
  const opened = new Set(rpg.opened);
  const g = rpg.started ? guide(rpg, { map: view.map, x: view.x, y: view.y }) : null;
  const pickups = [...map.pickups.filter((p) => !opened.has(`pk:${p.id}`)), ...bonus];
  const [fdx, fdy] = DELTA[view.dir], fx = view.x + fdx, fy = view.y + fdy;
  const focus = (() => {
    const fs = spawns.find((q) => q.x === fx && q.y === fy);
    if (fs) return `${fs.kind === 'native' ? 'Befriend' : 'Battle'} ${speciesOf(fs.speciesId).common} (LV ${fs.level})`;
    const fe = entityAt(map, fx, fy, (c) => evalCond(c, rpg));
    if (fe) return fe.kind === 'boss' ? `Challenge ${fe.name}` : `Talk to ${fe.name}`;
    if (interactAt(map, fx, fy)) return 'Look';
    if (tileAt(map, fx, fy, opened) in SEARCHABLE) return `Search the ${SEARCHABLE[tileAt(map, fx, fy, opened)]}`;
    if (tileAt(map, fx, fy, opened) === 'J') return view.dir === 'down' ? 'Hop down the ledge' : 'Ledge: hop down only';
    const ft = tileAt(map, fx, fy, opened);
    if (ft in OBSTACLE) { const need = OBSTACLE[ft]; const has = rpg.roster.some((c) => typeOf(c.speciesId) === need); return has ? `Clear ${OBSTACLE_NAME[ft]}` : `${OBSTACLE_NAME[ft]}: needs a ${need} plant`; }
    return '';
  })();
  const outdoorsRegion = !!map.region && !map.indoor;
  const treasure: { x: number; y: number }[] = [];
  map.tiles.forEach((row, ty) => [...row].forEach((c, tx) => { if ((c === 'C' && !opened.has(tileKey(map.id, tx, ty))) || (c === 'U' && !rpg.flags.pump_off)) treasure.push({ x: tx, y: ty }); }));
  const loot = [...pickups, ...treasure];
  const dots: Dot[] = [
    ...loot.map((q) => ({ x: q.x, y: q.y, color: DOT.item })),
    ...spawns.map((q) => ({ x: q.x, y: q.y, color: q.kind === 'blight' ? DOT.blight : DOT.native })),
    ...visibleEntities(map, show).filter((e) => e.kind !== 'boss').map((e) => ({ x: e.x, y: e.y, color: e.kind === 'trainer' && !rpg.flags[`tr:${e.id}`] ? DOT.trainer : DOT.person })),
    ...(g ? [{ x: g.x, y: g.y, color: DOT.goal, big: true }] : []),
    { x: view.x, y: view.y, color: DOT.you, big: true },
  ];
  const nearest = loot.reduce<{ x: number; y: number; d: number } | null>((best, q) => { const d = Math.abs(q.x - view.x) + Math.abs(q.y - view.y); return !best || d < best.d ? { x: q.x, y: q.y, d } : best; }, null);
  const readyStamps = fieldbook(rpg).filter((c) => c.ready).length;
  const rank = trailRank(rpg);

  return (
    <View style={styles.root} onLayout={(e) => setStageHeight(e.nativeEvent.layout.height)}>
      <WorldView map={map} x={view.x} y={view.y} dir={view.dir} moving={view.moving} snapKey={view.snap} avatarId={avatarId} opened={opened} restored={rpg.restored} show={show} alert={alert} scale={scale} insets={{ top: hudHeight + 12, bottom: controlHeight + (focus || toast ? 34 : 0) }} treasure={treasure} pops={pops} spawns={spawns} pickups={pickups} marker={g ? { x: g.x, y: g.y } : null} />

      {ui.k !== 'title' && (
        <View style={styles.hud} pointerEvents="box-none" onLayout={(e) => setHudHeight(e.nativeEvent.layout.height)}>
          <View style={{ flex: 1, marginRight: 6 }}>
            <PixelBox t={2} depth={1} padding={4} fill={px.cream}>
              <Text style={styles.hudTitle}>{map.name}</Text>
              {quest && !g ? <Text style={styles.hudSub} numberOfLines={2}>{quest}</Text> : null}
              {g && (
                <View style={styles.goRow}>
                  <View style={{ width: 12, height: 12, transform: [{ rotate: `${(Math.atan2(g.y - view.y, g.x - view.x) * 180) / Math.PI}deg` }] }}><Svg width={12} height={12} viewBox="-6 -6 12 12"><Polygon points="6,0 -5,-5 -5,5" fill="#C98A1B" /></Svg></View>
                  <Text style={[styles.hudSub, { flex: 1 }]} numberOfLines={2}>{g.label} · {g.dist} {g.dist === 1 ? "step" : "steps"}</Text>
                </View>
              )}
              <View style={styles.goRow}>
                {outdoorsRegion && <><View style={[styles.dot, { backgroundColor: '#3FD07A' }]} /><Text style={styles.hudSub}>friend</Text><View style={[styles.dot, { backgroundColor: '#E0533F', marginLeft: 6 }]} /><Text style={[styles.hudSub, { marginRight: 8 }]}>fight</Text></>}
                <Text style={styles.hudSub}>TEAM {alive}/{rpg.party.length} · DEW {rpg.dew}</Text>
                {outdoorsRegion && map.region && !rpg.restored.includes(map.region) && <Text style={[styles.hudSub, { color: '#B0392A' }]}>  BLIGHT {Math.min(rpg.blight[map.region] ?? 0, blightNeeded(map.region))}/{blightNeeded(map.region)}</Text>}
              </View>
              {nearest && <View style={styles.goRow}>
                <View style={{ width: 12, height: 12, transform: [{ rotate: `${(Math.atan2(nearest.y - view.y, nearest.x - view.x) * 180) / Math.PI}deg` }] }}><Svg width={12} height={12} viewBox="-6 -6 12 12"><Polygon points="6,0 -5,-5 -5,5" fill="#2F7FB5" /></Svg></View>
                <Text style={styles.hudSub}>{loot.length} {loot.length === 1 ? 'ITEM' : 'ITEMS'} HERE · NEAREST {nearest.d} STEPS</Text>
              </View>}
            </PixelBox>
          </View>
          <View style={{ gap: 6 }}>
            <Btn label="MENU" onPress={onMenu} fill={px.creamDeep} color={px.ink} />
            {ui.k === 'explore' && <Btn label="MAP" onPress={() => setUi({ k: 'map' })} fill={accent} />}
            {ui.k === 'explore' && readyStamps > 0 && <Btn tight label={`STAMPS ${readyStamps}`} onPress={() => setUi({ k: 'menu', tab: 'TRAILS' })} fill={px.gold} color={px.ink} />}
          </View>
        </View>
      )}

      {ui.k === 'explore' && (toast || focus) ? (
        <View style={[styles.focus, { bottom: controlHeight }]} pointerEvents="none"><PixelBox t={2} depth={1} padding={4} fill={toast ? '#FFF3D2' : px.cream}><Text style={styles.hudSub}>{toast || `A: ${focus}`}</Text></PixelBox></View>
      ) : null}
      {ui.k === 'explore' && controls && (
        <View style={[styles.controls, { opacity: 0.88 }]} pointerEvents="box-none">
          <DPad onMove={onMove} size={controlSize} />
          <ActionButton label="A" onPress={onAct} fill={accent} />
        </View>
      )}
      {ui.k === 'say' && <View style={styles.dialogue}><DialogueBox name={ui.who} line={ui.text} last={!runRef.current || runRef.current.queue.length === 0} onNext={pump} /></View>}
      {ui.k === 'choice' && <View style={styles.dialogue}><ChoiceBox who={ui.who} prompt={ui.prompt} options={ui.options} accent={accent} onPick={(i) => { if (runRef.current) runRef.current = choose(runRef.current, i); pump(); }} /></View>}
      {ui.k === 'title' && <TitleCard text={ui.text} sub={ui.sub} onDone={pump} />}
      {ui.k === 'shop' && <ShopView stock={ui.stock} dew={rpg.dew} accent={accent} onBuy={(item, price) => { const paid = spendDew(sref.current, price); if (paid) commit(() => giveItem(paid, item)); }} onClose={pump} />}
      {ui.k === 'starter' && <StarterView accent={accent} onPick={(id, d) => { trackEvent('adventure-start'); commit((s) => chooseStarter(s, id, d)); synced.current = true; teleport(START_POS.map, START_POS.x, START_POS.y, 'down'); startScript(PROLOGUE); }} />}
      {ui.k === 'befriend' && <BefriendView st={ui.st} accent={accent} onChoose={onKit} onClose={() => { pendingSpawn.current = null; setUi({ k: 'explore' }); }} />}
      {ui.k === 'battle' && <BattleView ui={ui.ui} accent={accent} onAct={onBattleAct} onSwitchOpen={(o) => setUi({ k: 'battle', ctx: ui.ctx, cmd: ui.cmd, ui: { ...ui.ui, switching: o } })} onRun={() => endBattle(true)} onEnd={() => endBattle(false)} />}
      {ui.k === 'menu' && <MenuView rpg={rpg} accent={accent} tab={ui.tab} onTab={(tab) => setUi({ k: 'menu', tab })} onToggle={(uid) => commit((s) => setParty(s, s.party.includes(uid) ? s.party.filter((x) => x !== uid) : [...s.party, uid]))} onClose={() => setUi({ k: 'explore' })} onClaim={(id) => { const result = claimChallenge(sref.current, id); if (result) { commit(() => result.state); showToast(`Stamped: ${result.title}`); } }} onCraft={(id) => { const next = craftAtCamp(sref.current, id); if (next) commit(() => next); }} onDuel={(code) => { const foes = decodeDuel(code); if (!foes) return; setUi({ k: 'explore' }); beginBattle({ c: 'battle', name: 'Friend duel', foes, friendly: true, trainerId: `duel:${code}` }); }} />}
      {ui.k === 'map' && <MiniMap map={map} opened={opened} dots={dots} checklist={checklist(rpg)} accent={accent} onClose={() => setUi({ k: 'explore' })} />}
      {ui.k === 'end' && (
        <Scrim style={{ zIndex: 10 }}>
          <PixelBox padding={10}>
            <Text style={styles.finale}>THE END</Text>
            <Text style={styles.hudSub}>Greenwood is restored.</Text>
            <Text style={styles.hudSub}>{rank.title} · {rank.stamps}/24 trail stamps</Text>
            <View style={styles.row}>{REGION_ORDER.map((id) => <PlantSprite key={id} species={speciesOf(REGIONS[id].guardian)} size={56} />)}</View>
            <Text style={styles.hudSub}>{rpg.saved.map((id) => speciesOf(id).common).join(' · ')}</Text>
            <View style={{ marginTop: 8 }}><Btn label="KEEP EXPLORING" onPress={() => setUi({ k: 'explore' })} fill={accent} /></View>
          </PixelBox>
        </Scrim>
      )}
      <Text style={styles.hidden}>{itemName('seed')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, marginTop: 6, marginBottom: 6, overflow: 'hidden' },
  goRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 2 }, dot: { width: 10, height: 10, borderWidth: 2, borderColor: px.ink },
  focus: { position: 'absolute', left: 6, right: 6, bottom: 184, alignItems: 'center' },
  hud: { position: 'absolute', top: 4, left: 4, right: 4, flexDirection: 'row', alignItems: 'flex-start' },
  hudTitle: { fontFamily: pixelFont, fontSize: 16, color: px.ink }, hudSub: { fontFamily: pixelFontRegular, fontSize: 14, letterSpacing: 0.3, color: px.ink },
  controls: { position: 'absolute', left: 6, right: 6, bottom: 6, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  dialogue: { position: 'absolute', left: 6, right: 6, bottom: 6, maxWidth: 680, alignSelf: 'center' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(14,27,19,0.8)', justifyContent: 'center', padding: 6, zIndex: 10 },
  finale: { fontFamily: pixelFont, fontSize: 26, color: px.ink, textAlign: 'center', marginBottom: 4 }, row: { flexDirection: 'row', justifyContent: 'space-around', marginVertical: 8 },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
});
