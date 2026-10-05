import Mapbox, { Camera, CircleLayer, FillLayer, Images, LineLayer, MapView, ShapeSource, SymbolLayer } from '@rnmapbox/maps';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { HexReadout } from '../map/HexReadout';
import { MAP_PAD } from '../map/hexGrid';
import { DISCOVERY_SOURCE, HEX_SOURCE, HOTSPOT_SOURCE, QUEST_SOURCE, animatedHexLayers, hotspotLayers, lowerHexLayers, markerLayers, selectionLayers } from '../map/hexLayers';
import { PATTERN_SCALE, patternAssets } from '../map/patterns';
import { buildBaseStyle, mapboxSchema, type StyleLayer } from '../map/pixelStyle';
import { useMapScene } from '../map/useMapScene';
import type { PlayerMotion } from './usePlayerMotion.native';

const mapboxToken = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN;
const baseStyleJSON = JSON.stringify(buildBaseStyle(mapboxSchema));
const patternImages = Object.fromEntries(Object.entries(patternAssets).map(([name, image]) => [name, { image, scale: PATTERN_SCALE }]));
const camel = (k: string) => k.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
type PressEvent = { features: { properties?: unknown }[] };

/** Renders a shared (platform-neutral) layer spec with rnmapbox's camelCase style props. */
function SpecLayer({ spec }: { spec: StyleLayer }) {
  const style: any = Object.fromEntries(Object.entries({ ...spec.layout, ...spec.paint }).map(([k, v]) => [camel(k), v]));
  const props: any = { id: spec.id, style, ...(spec.filter ? { filter: spec.filter } : {}), ...(spec.minzoom != null ? { minZoomLevel: spec.minzoom } : {}), ...(spec.maxzoom != null ? { maxZoomLevel: spec.maxzoom } : {}) };
  if (spec.type === 'fill') return <FillLayer {...props} />;
  if (spec.type === 'line') return <LineLayer {...props} />;
  if (spec.type === 'circle') return <CircleLayer {...props} />;
  return <SymbolLayer {...props} />;
}

/** Own component so the ~9 fps timer re-renders two layers, never the map screen. */
function AnimatedHexLayers() {
  const [tick, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick((n) => n + 1), 110); return () => clearInterval(t); }, []);
  return <>{animatedHexLayers(tick).map((s) => <SpecLayer key={s.id} spec={s} />)}</>;
}

export function MapWorld({ motion, pad = MAP_PAD, compact = false }: { motion: PlayerMotion; pad?: { top: number; bottom: number }; compact?: boolean }) {
  const { grid, selectedId, selected, select, selectHotspot, viewAt } = useMapScene();
  const spots = useMemo(() => hotspotLayers(), []);
  useEffect(() => { if (mapboxToken) Mapbox.setAccessToken(mapboxToken); }, []);
  const lower = useMemo(() => lowerHexLayers(), []);
  const upper = useMemo(() => selectionLayers(selectedId), [selectedId]);
  const markers = useMemo(() => markerLayers(), []);
  const camera = useMemo(() => motion.coordinate, [motion.coordinate]);
  const pick = (event: PressEvent) => { const id = (event.features[0]?.properties as { id?: string } | undefined)?.id; if (id) select(id); };

  if (!mapboxToken || !/^pk\.[\w-]{30,}/.test(mapboxToken)) return <View style={styles.missing}><Text style={styles.missingTitle}>Map connection needed</Text><Text style={styles.missingText}>Add your public Mapbox token to show live terrain.</Text></View>;
  return <View style={StyleSheet.absoluteFill}>
    <MapView style={StyleSheet.absoluteFill} styleJSON={baseStyleJSON} onMapIdle={(e: { properties: { center: number[]; zoom: number } }) => { const [lng, lat] = e.properties.center; if (e.properties.zoom >= 13) viewAt(lat, lng); }} logoEnabled={false} compassEnabled={false} scaleBarEnabled={false} rotateEnabled={false} pitchEnabled={false}>
      <Images images={patternImages as any} />
      <Camera centerCoordinate={camera} padding={{ paddingTop: pad.top, paddingBottom: pad.bottom, paddingLeft: 0, paddingRight: 0 }} zoomLevel={16.1} minZoomLevel={14} maxZoomLevel={18.5} animationMode="flyTo" animationDuration={900} />
      <ShapeSource id={HEX_SOURCE} shape={grid.cells} onPress={pick}>
        <>
          {lower.map((s) => <SpecLayer key={s.id} spec={s} />)}
          <AnimatedHexLayers />
          {upper.map((s) => <SpecLayer key={s.id} spec={s} />)}
        </>
      </ShapeSource>
      <ShapeSource id={QUEST_SOURCE} shape={grid.quests}><SpecLayer spec={markers[1]} /></ShapeSource>
      <ShapeSource id={DISCOVERY_SOURCE} shape={grid.discoveries}><SpecLayer spec={markers[0]} /></ShapeSource>
      <ShapeSource id={HOTSPOT_SOURCE} shape={grid.hotspots as any} onPress={(e: PressEvent) => { const id = (e.features[0]?.properties as { id?: string } | undefined)?.id; if (id) selectHotspot(id); }}>
        <>{spots.map((s) => <SpecLayer key={s.id} spec={s} />)}</>
      </ShapeSource>
    </MapView>
    <HexReadout cell={selected} top={compact ? 16 : undefined} />
  </View>;
}

const styles = StyleSheet.create({ missing: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: '#B8D77C' }, missingTitle: { color: '#13301D', fontSize: 20, fontWeight: '800' }, missingText: { color: '#2F5A38', marginTop: 8, textAlign: 'center' } });
