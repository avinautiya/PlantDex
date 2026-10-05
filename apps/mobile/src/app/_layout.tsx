import { PixelifySans_500Medium, PixelifySans_700Bold, useFonts } from '@expo-google-fonts/pixelify-sans';
import { Stack } from 'expo-router';
import { DexProvider } from '../features/dex/DexProvider';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

export default function RootLayout() {
  const [loaded, error] = useFonts({ PixelifySans_500Medium, PixelifySans_700Bold });
  if (!loaded && !error) return null;
  return <GestureHandlerRootView style={{ flex: 1 }}><DexProvider><Stack screenOptions={{ headerShown: false }} /></DexProvider></GestureHandlerRootView>;
}
