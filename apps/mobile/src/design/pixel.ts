import { Platform } from 'react-native';

/** Pixel-game palette shared by the HUD and the web terrain preview. */
export const px = {
  ink: '#2E2A3B',
  inkSoft: '#5B5670',
  cream: '#FFF3D2',
  creamDeep: '#F2DDA8',
  shadow: 'rgba(46, 42, 59, 0.42)',
  leaf: '#4FA85A',
  leafDark: '#2F7A4B',
  gold: '#F5B83D',
  coral: '#E8684A',
  sky: '#6EC4E8',
} as const;

export const pixelFont = Platform.select({
  web: '"PixelifySans_700Bold", "PixelifySans_400Regular", monospace',
  default: 'PixelifySans_700Bold',
});
export const pixelFontRegular = Platform.select({
  web: '"PixelifySans_500Medium", "PixelifySans_400Regular", monospace',
  default: 'PixelifySans_500Medium',
});

/** Crisp nearest-neighbour scaling for sprite sheets (web needs an explicit hint). */
export const crispImage = (Platform.OS === 'web' ? { imageRendering: 'pixelated' } : {}) as object;

/** react-native-svg has no shapeRendering prop; on web it is honoured as CSS. */
export const crispSvg = (Platform.OS === 'web' ? { shapeRendering: 'crispEdges' } : {}) as object;
