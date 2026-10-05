import Mapbox, { Camera, FillLayer, LineLayer, MapView, ShapeSource } from '@rnmapbox/maps';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { PlayerMotion } from './usePlayerMotion.native';
import { mockHexCells } from './mockCells';
import type { HexCellProperties } from '../../types/world';

const initialHex = mockHexCells.features[0].properties;
const mapboxToken = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN;
type MapPressEvent = { features: { properties?: unknown }[] };

const fillStyle: any = { fillColor: ['match', ['get', 'state'], 'self', '#73D2A0', 'explored', '#A2DE99', 'other', '#D5E6B5', 'contested', '#F6CC72', 'rgba(255,255,255,0.15)'], fillOpacity: ['match', ['get', 'state'], 'unexplored', 0.12, 0.28] };
const lineStyle: any = { lineColor: 'rgba(66, 138, 107, 0.44)', lineWidth: 1.25, lineOpacity: 0.74 };

export function MapWorld({ motion }: { motion: PlayerMotion }) {
  const [selected, setSelected] = useState<HexCellProperties>(initialHex);
  useEffect(() => { if (mapboxToken) Mapbox.setAccessToken(mapboxToken); }, []);
  const camera = useMemo(() => motion.coordinate, [motion.coordinate]);
  const selectHex = (event: MapPressEvent) => { const properties = event.features[0]?.properties as HexCellProperties | undefined; if (properties?.id) setSelected(properties); };

  if (!mapboxToken) return <View style={styles.missing}><Text style={styles.missingTitle}>Map connection needed</Text><Text style={styles.missingText}>Add your public Mapbox token to show live terrain.</Text></View>;
  return <MapView style={StyleSheet.absoluteFill} styleURL="mapbox://styles/mapbox/outdoors-v12" logoEnabled={false} compassEnabled={false} scaleBarEnabled={false}>
    <Camera centerCoordinate={camera} zoomLevel={16.1} animationMode="flyTo" animationDuration={900} />
    <ShapeSource id="territory-cells" shape={mockHexCells} onPress={selectHex}><FillLayer id="territory-fill" style={fillStyle} /><LineLayer id="territory-lines" style={lineStyle} /><LineLayer id="selected-edge" filter={['==', ['get', 'id'], selected.id]} style={{ lineColor: '#FFFFFF', lineWidth: 3, lineOpacity: 0.9 }} /></ShapeSource>
  </MapView>;
}

const styles = StyleSheet.create({ missing: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: '#E8F8ED' }, missingTitle: { color: '#2C6554', fontSize: 20, fontWeight: '800' }, missingText: { color: '#63917F', marginTop: 8, textAlign: 'center' } });
