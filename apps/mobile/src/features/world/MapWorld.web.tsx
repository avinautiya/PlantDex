import type * as MapLibre from 'maplibre-gl';
import { useEffect, useRef } from 'react';
import { Asset } from 'expo-asset';
import { StyleSheet, View } from 'react-native';
import { HexReadout } from '../map/HexReadout';
import { MAP_PAD } from '../map/hexGrid';
import { DISCOVERY_SOURCE, HEX_SOURCE, HOTSPOT_SOURCE, QUEST_SOURCE, animatedHexLayers, hotspotLayers, lowerHexLayers, markerLayers, selectionLayers } from '../map/hexLayers';
import { PATTERN_SCALE, patternAssets } from '../map/patterns';
import { buildBaseStyle, openMapTilesSchema } from '../map/pixelStyle';
import { useMapScene } from '../map/useMapScene';
import type { PlayerMotion } from './usePlayerMotion.native';

/**
 * Web dev preview of the PlantDex map style. MapLibre + OpenFreeMap tiles (no token),
 * same style builder and same hex/marker layer specs as native; only the tile schema differs.
 * Not proof of native rendering; see docs/PIXEL_MAP_DIRECTION.md.
 */
const webSchema = { ...openMapTilesSchema, source: { ...openMapTilesSchema.source, attribution: '© OpenFreeMap © OpenMapTiles Data from OpenStreetMap' } };

const MAPLIBRE_VERSION = '5.24.0';
let libPromise: Promise<typeof MapLibre> | undefined;
/**
 * Dev-preview only: MapLibre is loaded from a CDN because Metro cannot serve its web worker.
 * (The npm package is a devDependency for types only. Native never imports this file.)
 */
function loadMapLibre(): Promise<typeof MapLibre> {
  libPromise ??= new Promise((resolve, reject) => {
    const base = `https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/`;
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = `${base}maplibre-gl.css`; document.head.appendChild(css);
    const script = document.createElement('script'); script.src = `${base}maplibre-gl.js`;
    script.onload = () => resolve((window as any).maplibregl);
    script.onerror = () => reject(new Error('Could not load MapLibre from CDN'));
    document.head.appendChild(script);
  });
  return libPromise;
}

function loadImageData(uri: string): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width; canvas.height = img.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      resolve(ctx.getImageData(0, 0, img.width, img.height));
    };
    img.onerror = reject;
    img.src = uri;
  });
}

/** `pad` keeps the player in the visible gap between overlays; `compact` is the desktop stage, which has no overlays on top. */
export function MapWorld({ motion, pad = MAP_PAD, compact = false }: { motion: PlayerMotion; pad?: { top: number; bottom: number }; compact?: boolean }) {
  const host = useRef<View>(null);
  const mapRef = useRef<MapLibre.Map | null>(null);
  const { grid, selectedId, selected, select, selectHotspot, viewAt } = useMapScene();
  const padRef = useRef(pad);
  const live = useRef({ grid, selectedId, select, selectHotspot, viewAt });
  useEffect(() => { live.current = { grid, selectedId, select, selectHotspot, viewAt }; });

  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    (async () => {
      const maplibregl = await loadMapLibre();
      const entries = await Promise.all(Object.entries(patternAssets).map(async ([name, asset]) => [name, await loadImageData(Asset.fromModule(asset).uri)] as const));
      if (disposed || !host.current) return;
      const images = new Map(entries);
      const map = new maplibregl.Map({
        container: host.current as unknown as HTMLElement,
        style: buildBaseStyle(webSchema) as any,
        center: motion.coordinate, zoom: 16.1, minZoom: 14, maxZoom: 18.5,
        dragRotate: false, pitchWithRotate: false, touchPitch: false,
        attributionControl: { compact: true },
      });
      mapRef.current = map;
      map.setPadding({ top: padRef.current.top, bottom: padRef.current.bottom, left: 0, right: 0 });
      (window as any).__plantdexMap = map; // dev-preview hook for visual checks
      map.touchZoomRotate.disableRotation();
      const supply = (name: string) => { const data = images.get(name); if (data && !map.hasImage(name)) map.addImage(name, data, { pixelRatio: PATTERN_SCALE }); };
      map.on('styleimagemissing', (e: { id: string }) => supply(e.id));
      map.on('load', () => {
        images.forEach((_, name) => supply(name));
        const { grid: g, selectedId: sel } = live.current;
        map.addSource(HEX_SOURCE, { type: 'geojson', data: g.cells as any });
        map.addSource(QUEST_SOURCE, { type: 'geojson', data: g.quests as any });
        map.addSource(DISCOVERY_SOURCE, { type: 'geojson', data: g.discoveries as any });
        map.addSource(HOTSPOT_SOURCE, { type: 'geojson', data: g.hotspots as any });
        [...lowerHexLayers(), ...animatedHexLayers(0), ...selectionLayers(sel), ...markerLayers(), ...hotspotLayers()].forEach((l) => map.addLayer(l as any));
        map.on('click', (e: { point: MapLibre.PointLike }) => {
          const spot = map.queryRenderedFeatures(e.point, { layers: ['hotspot-halo', 'hotspot-pin'] })[0]?.properties?.id as string | undefined;
          if (spot) { live.current.selectHotspot(spot); return; }
          const hit = map.queryRenderedFeatures(e.point, { layers: ['hex-hit'] })[0];
          const id = hit?.properties?.id as string | undefined;
          if (id) live.current.select(id);
        });
        // wherever the map is looking, make sure plant hotspots are loaded there (debounced, cached, API-capped)
        let panTimer: ReturnType<typeof setTimeout> | undefined;
        map.on('moveend', () => { clearTimeout(panTimer); panTimer = setTimeout(() => { const c = map.getCenter(); if (map.getZoom() >= 13) live.current.viewAt(c.lat, c.lng); }, 700); });
        let tick = 0;
        timer = setInterval(() => {
          tick += 1;
          animatedHexLayers(tick).forEach((l) => { Object.entries(l.paint ?? {}).forEach(([k, v]) => { if (k === 'line-dasharray' || k === 'line-opacity') map.setPaintProperty(l.id, k, v as any); }); });
        }, 110);
      });
    })();
    return () => { disposed = true; if (timer) clearInterval(timer); mapRef.current?.remove(); mapRef.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    // gate on the source existing, not on isStyleLoaded(): that is false whenever any tile is loading, i.e. right after every pan
    if (!map || !map.getSource(HEX_SOURCE)) return;
    (map.getSource(HEX_SOURCE) as MapLibre.GeoJSONSource | undefined)?.setData(grid.cells as any);
    (map.getSource(QUEST_SOURCE) as MapLibre.GeoJSONSource | undefined)?.setData(grid.quests as any);
    (map.getSource(DISCOVERY_SOURCE) as MapLibre.GeoJSONSource | undefined)?.setData(grid.discoveries as any);
    (map.getSource(HOTSPOT_SOURCE) as MapLibre.GeoJSONSource | undefined)?.setData(grid.hotspots as any);
  }, [grid]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getLayer('hex-hit')) return;
    selectionLayers(selectedId).forEach((l) => { if (l.filter) map.setFilter(l.id, l.filter); });
  }, [selectedId]);

  const padTop = pad.top, padBottom = pad.bottom;
  useEffect(() => { padRef.current = { top: padTop, bottom: padBottom }; mapRef.current?.easeTo({ padding: { top: padTop, bottom: padBottom, left: 0, right: 0 }, duration: 0 }); }, [padTop, padBottom]);
  useEffect(() => { mapRef.current?.easeTo({ center: motion.coordinate, duration: 900 }); }, [motion.coordinate]);

  return <View style={styles.world}>
    <View ref={host} style={styles.host} />
    <HexReadout cell={selected} top={compact ? 16 : undefined} />
  </View>;
}

const styles = StyleSheet.create({ host: { width: '100%', height: '100%' }, world: { ...StyleSheet.absoluteFill, backgroundColor: '#B8D77C' } });
