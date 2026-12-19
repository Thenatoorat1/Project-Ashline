"""Cięcie arkuszy chodu wrogów (4 rzędy kierunków x N klatek) na paski <typ>_walk_<DIR>.webp.

Użycie: python3 tools/walk.py <arkuszA.png> <arkuszB.png> <typ> [outdir=game/assets/enemies]
Arkusz A: rzędy S, SW, W, NW; arkusz B: rzędy N, NE, E, SE. Klatki wykrywane po przerwach w kolumnach
(model rysuje 7 lub 8 klatek w rzędzie); N = najmniejsza liczba w którymkolwiek rzędzie.
Wynik: pasek N klatek (poziomo) na kierunek, stopy na dolnej krawędzi, środek stóp w środku klatki;
<typ>_walk.json = {fw, fh, n}.
"""
import sys, os, json
import numpy as np
from PIL import Image
from scipy import ndimage as nd

A, B, typ = sys.argv[1:4]
out = sys.argv[4] if len(sys.argv) > 4 else os.path.join(os.path.dirname(__file__), '..', 'game', 'assets', 'enemies')
os.makedirs(out, exist_ok=True)
DIRS = ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE']
MAXH = 300

def rows_of(path):
    im = np.asarray(Image.open(path).convert('RGBA')).astype(np.uint8)
    H, W = im.shape[:2]
    res = []
    for r in range(4):
        sub = im[r * H // 4:(r + 1) * H // 4]
        al = sub[..., 3] > 40
        col = al.any(0)
        col = nd.binary_closing(col, iterations=4)
        lab, n = nd.label(col)
        spans = [(np.where(lab == i)[0].min(), np.where(lab == i)[0].max() + 1) for i in range(1, n + 1)]
        spans = [s for s in spans if s[1] - s[0] > 25]
        frames = []
        for x0, x1 in spans:
            f = sub[:, x0:x1].copy()
            m = f[..., 3] > 40
            l2, k = nd.label(nd.binary_dilation(m, iterations=5))
            if k > 1:
                sz = nd.sum(m, l2, range(1, k + 1)); f[..., 3][l2 != 1 + int(np.argmax(sz))] = 0
                m = f[..., 3] > 40
            ys, xs = np.where(m)
            y0, y1, xa, xb = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            low = m[int(y1 - (y1 - y0) * .06):y1]
            fx = np.where(low)[1].mean() if low.any() else (xa + xb) / 2
            frames.append((f[y0:y1, xa:xb], fx - xa))
        res.append(frames)
    return res

rows = rows_of(A) + rows_of(B)
N = min(len(r) for r in rows)
print('frames per row', [len(r) for r in rows], '-> N', N)
fh = max(f[0].shape[0] for r in rows for f in r[:N])
half = max(max(f[1], f[0].shape[1] - f[1]) for r in rows for f in r[:N])
fw = int(np.ceil(half * 2)); sc = MAXH / fh
ofw = int(round(fw * sc))
for d, r in zip(DIRS, rows):
    strip = Image.new('RGBA', (ofw * N, MAXH), (0, 0, 0, 0))
    for i, (img, fx) in enumerate(r[:N]):
        im = Image.fromarray(img).convert('RGBA')
        w, h = int(round(im.width * sc)), int(round(im.height * sc))
        im = im.resize((w, h), Image.LANCZOS)
        strip.alpha_composite(im, (int(round(i * ofw + ofw / 2 - fx * sc)), MAXH - h))
    strip.save(os.path.join(out, f'{typ}_walk_{d}.webp'), quality=88, method=6)
# hk: mnożnik wysokości rysowania klatki względem ETYPES.h tak, by postać miała tę samą wysokość co w sprite'ach idle
hk = 0.75
idle = os.path.join(os.path.dirname(__file__), '..', 'game', 'assets', 'enemies', f'{typ}_S.webp')
if os.path.exists(idle):
    ia = np.asarray(Image.open(idle).convert('RGBA'))[..., 3] > 40
    hi = np.ptp(np.where(ia.any(1))[0]) + 1
    hw = np.mean([f[0].shape[0] * sc for f in rows[0][:N]])
    hk = round(0.75 * hi / hw, 3)
json.dump({'fw': ofw, 'fh': MAXH, 'n': N, 'hk': hk}, open(os.path.join(out, f'{typ}_walk.json'), 'w'))
print(typ, ofw, MAXH, N, hk)
