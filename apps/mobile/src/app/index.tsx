import { Redirect } from 'expo-router';
import { Platform } from 'react-native';
import { LandingScreen } from '../features/landing/LandingScreen';

/** The website opens on the home screen; the phone app goes straight into the game. */
export default function Index() {
  return Platform.OS === 'web' ? <LandingScreen /> : <Redirect href="/play" />;
}
