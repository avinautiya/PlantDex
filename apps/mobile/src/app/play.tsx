import Head from 'expo-router/head';
import { DesktopShell } from '../features/web/DesktopShell';
import { ExplorationScreen } from '../features/world/ExplorationScreen';

export default function Play() {
  return <DesktopShell><Head><title>Play · PlantDex</title></Head><ExplorationScreen /></DesktopShell>;
}
