import Head from 'expo-router/head';
import { Platform } from 'react-native';
import { DesktopShell } from '../features/web/DesktopShell';
import { ExplorationScreen } from '../features/world/ExplorationScreen';

export default function Play() {
  return <DesktopShell>{Platform.OS === 'web' && <Head><title>Play · PlantDex</title></Head>}<ExplorationScreen /></DesktopShell>;
}
