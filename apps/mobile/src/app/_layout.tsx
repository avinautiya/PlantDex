import { PixelifySans_500Medium, PixelifySans_700Bold, useFonts } from '@expo-google-fonts/pixelify-sans';
import { Stack, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { trackEvent, trackPage } from '../lib/analytics';
import { injectWebStyle } from '../lib/webStyle';

injectWebStyle();

export default function RootLayout() {
  const [loaded, error] = useFonts({ PixelifySans_500Medium, PixelifySans_700Bold });
  const path = usePathname();
  // anonymous page counts for research (web only, off unless a GoatCounter code is configured)
  useEffect(() => { trackPage(path); if (path === '/play') trackEvent('play-start'); }, [path]);
  if (!loaded && !error) return null;
  return <GestureHandlerRootView style={{ flex: 1 }}><Stack screenOptions={{ headerShown: false, animation: 'none' }} /></GestureHandlerRootView>;
}
