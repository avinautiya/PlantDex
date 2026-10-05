#!/usr/bin/env python3
"""Generate PlantDex pixel map patterns/icons (nearest-neighbour, 1 art pixel = ART px).
Run: python3 scripts/gen-map-patterns.py   (needs Pillow)"""
from pathlib import Path
from PIL import Image

ART = 4  # device pixels per art pixel; the map registers these images at scale 2 => 2pt per art pixel
OUT = Path(__file__).resolve().parent.parent / 'assets' / 'map'
OUT.mkdir(parents=True, exist_ok=True)

def hexa(h, a=255):
    h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

def save(name, grid, key):
    h, w = len(grid), len(grid[0])
    img = Image.new('RGBA', (w * ART, h * ART), (0, 0, 0, 0))
    for y, row in enumerate(grid):
        for x, c in enumerate(row):
            if c in key:
                for dy in range(ART):
                    for dx in range(ART):
                        img.putpixel((x * ART + dx, y * ART + dy), key[c])
    img.save(OUT / f'{name}.png')

def blank(w, h): return [['.'] * w for _ in range(h)]
def put(g, pts, c):
    for x, y in pts: g[y][x % len(g[0])] = c
def rows(g): return [''.join(r) for r in g]

# fog dithers: Bayer 4x4 ordered thresholds
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
for name, n in (('fog-lo', 4), ('fog-mid', 8), ('fog-hi', 11)):
    g = [['D' if BAYER[y][x] < n else '.' for x in range(4)] for y in range(4)]
    save(name, rows(g), {'D': hexa('0E1B13', 200)})

# park grass tufts (8x8)
g = blank(8, 8)
put(g, [(1, 2), (1, 3), (2, 3)], 'T'); put(g, [(5, 6), (5, 7), (6, 7)], 'T'); put(g, [(5, 1)], 'L'); put(g, [(2, 6)], 'L')
save('grass-tuft', rows(g), {'T': hexa('5FA94E', 190), 'L': hexa('B9E27A', 200)})

# woodland canopy clusters (8x8)
g = blank(8, 8)
put(g, [(1, 1), (2, 1), (1, 2), (2, 2)], 'D'); put(g, [(2, 1)], 'L')
put(g, [(5, 5), (6, 5), (5, 6), (6, 6)], 'D'); put(g, [(6, 5)], 'L')
put(g, [(5, 1)], 'D'); put(g, [(1, 6)], 'D')
save('canopy', rows(g), {'D': hexa('2F7A4B', 215), 'L': hexa('7FC77A', 230)})

# water dither/wave (8x8)
g = blank(8, 8)
put(g, [(1, 2), (2, 2), (3, 2)], 'W'); put(g, [(5, 6), (6, 6), (7, 6)], 'W'); put(g, [(2, 5)], 'D'); put(g, [(6, 1)], 'D')
save('water-wave', rows(g), {'W': hexa('B6E6E0', 170), 'D': hexa('3E8E9F', 120)})

# explored ground texture: warm specks + tiny sprigs (8x8)
g = blank(8, 8)
put(g, [(2, 1)], 'Y'); put(g, [(6, 4)], 'Y'); put(g, [(0, 6)], 'Y')
put(g, [(4, 2), (4, 3)], 'G'); put(g, [(1, 5), (1, 4)], 'G'); put(g, [(7, 7)], 'G')
save('explored-ground', rows(g), {'Y': hexa('F6D66B', 130), 'G': hexa('4E893E', 110)})

# 12x12 icons: discoveries (common/rare/legendary) and quest marker
K = {'o': hexa('131F16'), 'g': hexa('6BC46A'), 'G': hexa('2F7A4B'), 'y': hexa('F6C743'), 'Y': hexa('FFE98A'),
     'c': hexa('FBF9EC'), 'r': hexa('E8684A'), 'b': hexa('B9E27A')}
save('icon-sprout', [
    '............', '....oooo....', '...oggggo...', '..oggbbggo..', '..ogggggGo..', '...oggGGo...',
    '....oGGo....', '.....oo.....', '.....oG.....', '.....oG.....', '....ooGoo...', '............'], K)
save('icon-fern', [
    '............', '.....oo.....', '...o.oGo.o..', '..oGooGooGo.', '..oggoGogGo.', '...oggGggo..',
    '....ogGgo...', '.....oGo....', '.....oGo....', '.....oGo....', '....ooGoo...', '............'], K)
save('icon-bloom', [
    '............', '....oyyo....', '..oyoYYoyo..', '.oyYyYYyYyo.', '.oyYYocoYYyo'[:12], '..oyoYYoyo..',
    '...oyyyyo...', '....oGGo....', '.....oG.....', '..oG.oG.Go..', '...oGoGGo...', '............'], K)
save('icon-quest', [
    '.....oo.....', '....oyyo....', '...oyYYyo...', '..oyYccYyo..', '.oyYcoocYyo.', 'oyYcoyyocYyo',
    '.oyYcoocYyo.', '..oyYccYyo..', '...oyYYyo...', '....oyyo....', '.....oo.....', '............'], K)
print('wrote', sorted(p.name for p in OUT.glob('*.png')))
