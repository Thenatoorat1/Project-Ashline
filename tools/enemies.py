"""Wycina arkusze 8 kierunków wrogów (4x2, przezroczyste tło lub magenta) na pojedyncze sprite'y.

Użycie:  python3 tools/enemies.py <arkusz.png> <typ> [outdir=game/assets/enemies]
Kolejność komórek w arkuszu: S, SW, W, NW (rząd 1), N, NE, E, SE (rząd 2) = kierunki ekranu.
Wynik: <outdir>/<typ>_<DIR>.webp, DIR = E,SE,S,SW,W,NW,N,NE (jak w game.js WDIRS).
Wszystkie 8 klatek typu mają ten sam rozmiar; punkt oparcia (stopy) = środek dolnej krawędzi.
"""
import sys, os, json
import numpy as np
from PIL import Image
from scipy import ndimage as nd

src, typ = sys.argv[1], sys.argv[2]
out = sys.argv[3] if len(sys.argv) > 3 else os.path.join(os.path.dirname(__file__), '..', 'game', 'assets', 'enemies')
os.makedirs(out, exist_ok=True)
ORDER = ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE']
MAXH = 400  # wysokość klatki w pikselach (wyjście)

im = Image.open(src).convert('RGBA')
a = np.asarray(im).astype(np.float32)
R, G, B, A = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
if A.min() > 250:  # brak przezroczystości: klucz magenta
    mag = np.minimum(R, B) - G
    A = (1 - np.clip((mag - 40) / 50, 0, 1)) * 255
    spill = np.clip(mag, 0, None)
    a[..., 0] -= spill * .75; a[..., 2] -= spill * .75
a[..., 3] = A
# zlikwiduj ewentualne magentowe obwódki na półprzezroczystych krawędziach
m = np.clip(np.minimum(a[..., 0], a[..., 2]) - a[..., 1], 0, None)
edge = (a[..., 3] < 250)
a[..., 0] -= np.where(edge, m * .8, 0); a[..., 2] -= np.where(edge, m * .8, 0)
a = a.clip(0, 255)

H, W = A.shape
cw, ch = W // 4, H // 2
cells = {}
for i, d in enumerate(ORDER):
    r, c = divmod(i, 4)
    sub = a[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]
    al = sub[..., 3] > 40
    lab, n = nd.label(nd.binary_dilation(al, iterations=6))
    if n == 0:
        raise SystemExit(f'pusta komórka {d}')
    sizes = nd.sum(al, lab, range(1, n + 1))
    keep = lab == (1 + int(np.argmax(sizes)))  # największy obiekt = postać (+ broń)
    al &= keep
    sub = sub.copy(); sub[~keep, 3] = 0
    ys, xs = np.where(al)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    # x stóp: średnia kolumn w dolnych 5% wysokości
    low = al[int(y1 - (y1 - y0) * .05):y1]
    fx = np.where(low)[1].mean() if low.any() else (x0 + x1) / 2
    cells[d] = (sub[y0:y1, x0:x1], fx - x0)

fh = max(c[0].shape[0] for c in cells.values())
half = max(max(c[1], c[0].shape[1] - c[1]) for c in cells.values())
fw = int(np.ceil(half * 2))
sc = MAXH / fh
meta = {'fw': int(round(fw * sc)), 'fh': MAXH}
for d, (img, fx) in cells.items():
    canvas = np.zeros((fh, fw, 4), np.float32)
    oy = fh - img.shape[0]
    ox = int(round(fw / 2 - fx))
    canvas[oy:oy + img.shape[0], ox:ox + img.shape[1]] = img
    pil = Image.fromarray(canvas.astype(np.uint8), 'RGBA').resize((meta['fw'], MAXH), Image.LANCZOS)
    pil.save(os.path.join(out, f'{typ}_{d}.webp'), quality=88, method=6)
json.dump(meta, open(os.path.join(out, f'{typ}.json'), 'w'))
print(typ, meta)
