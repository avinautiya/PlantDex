import { memo } from 'react';
import Svg, { Rect } from 'react-native-svg';
import { crispSvg } from '../design/pixel';

/** 8x8 one-bit icons. 'X' = pixel on. */
export const ICONS = {
  map: ['..XXXX..', '.XXXXXX.', 'XXX..XXX', 'XXX..XXX', '.XXXXXX.', '..XXXX..', '...XX...', '....X...'],
  dex: ['.....XXX', '...XXXXX', '..XXXXXX', '.XXXXXX.', 'XXXXXX..', 'XXXX....', 'X.X.....', 'X.......'],
  skins: ['...XX...', '...XX...', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '..XXXX..', '.XX..XX.', '.X....X.'],
  quests: ['XXXXXX..', 'XXXXXXX.', 'XXXXXX..', 'X.......', 'X.......', 'X.......', 'X.......', 'X.......'],
  profile: ['..XXXX..', '.XXXXXX.', '.XXXXXX.', '..XXXX..', '...XX...', '.XXXXXX.', 'XXXXXXXX', 'XXXXXXXX'],
  sun: ['X..XX..X', '.X.XX.X.', '..XXXX..', 'XXXXXXXX', 'XXXXXXXX', '..XXXX..', '.X.XX.X.', 'X..XX..X'],
  scan: ['XX....XX', 'X......X', '........', '...XX...', '...XX...', '........', 'X......X', 'XX....XX'],
  trophy: ['XXXXXXXX', 'X.XXXX.X', 'X.XXXX.X', '.XXXXXX.', '..XXXX..', '...XX...', '...XX...', '.XXXXXX.'],
  locate: ['...XX...', '...XX...', '........', 'XX.XX.XX', 'XX.XX.XX', '........', '...XX...', '...XX...'],
} as const;
export type IconName = keyof typeof ICONS;

function PixelIconBase({ name, size = 24, color }: { name: IconName; size?: number; color: string }) {
  const rows = ICONS[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 8 8" style={crispSvg}>
      {rows.flatMap((row, y) => [...row].map((c, x) => (c === 'X' ? <Rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={color} /> : null)))}
    </Svg>
  );
}
export const PixelIcon = memo(PixelIconBase);
