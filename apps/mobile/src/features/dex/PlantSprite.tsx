import { memo } from 'react';
import Svg, { Rect } from 'react-native-svg';
import { crispSvg } from '../../design/pixel';
import { SPRITE_SIZE, spriteGrid } from './sprites';
import type { Species } from './species';

type Props = { species: Species; size?: number; /** Unlogged plants show as a flat silhouette. */ silhouette?: boolean; silhouetteColor?: string };

function PlantSpriteBase({ species, size = 56, silhouette = false, silhouetteColor = '#122419' }: Props) {
  const grid = spriteGrid(species.sprite.kind, species.sprite.pal);
  const rects: { x: number; y: number; w: number; fill: string }[] = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < SPRITE_SIZE) {
      const c = row[x];
      if (!c) { x++; continue; }
      let e = x + 1;
      while (e < SPRITE_SIZE && row[e] === c) e++;
      rects.push({ x, y, w: e - x, fill: silhouette ? silhouetteColor : c });
      x = e;
    }
  });
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${SPRITE_SIZE} ${SPRITE_SIZE}`} style={crispSvg}>
      {rects.map((r, i) => <Rect key={i} x={r.x} y={r.y} width={r.w + 0.02} height={1.02} fill={r.fill} />)}
    </Svg>
  );
}
export const PlantSprite = memo(PlantSpriteBase);
