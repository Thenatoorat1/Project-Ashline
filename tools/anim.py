"""Cięcie arkuszy animacji (8 rzędów kierunków x N kolumn klatek, przezroczyste tło) na paski <prefix>_<DIR>.webp.

Użycie:  python3 tools/anim.py <arkusz.png> <outdir> <prefix> <kolumny> [stand|crouch]
Rzędy arkusza: S, SW, W, NW, N, NE, E, SE (kierunki ekranu, jak w game.js WDIRS). Wynik: <outdir>/<prefix>_<DIR>.webp
(pasek N klatek obok siebie) i wpis w <outdir>/anims.js (window.ENEMY_ANIMS) z {fw, fh, n, ay}:
  fw,fh – rozmiar klatki w px, ay – odległość linii stóp (pierwsza klatka) od górnej krawędzi klatki, stopy w środku szerokości.
Skala: stojąca postać ma 400 px (jak sprite idle). 'stand' – wysokość klatki 1 = 400 px; 'crouch' – klatka 1 = 0,66 × 400 px.
Klatki zachowują położenie względem klatki 1 (upadek do tyłu przesuwa postać), więc nie centrujemy każdej osobno.
"""
import sys, os, json, re
import numpy as np
from PIL import Image
from scipy import ndimage as nd

src, out, prefix, cols = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
mode = sys.argv[5] if len(sys.argv) > 5 else 'stand'
feet = len(sys.argv) > 6 and sys.argv[6] == 'feet'  # każda klatka wyrównana do własnych stóp (reakcje bez znoszenia na bok)
DIRS = ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE']
STAND_H, CROUCH_K = 400, 0.66
os.makedirs(out, exist_ok=True)
a = np.asarray(Image.open(src).convert('RGBA')).copy()
H, W = a.shape[:2]
cw, ch = W / cols, H / 8

def cell(r, c):
    y0, y1, x0, x1 = int(round(r * ch)), int(round((r + 1) * ch)), int(round(c * cw)), int(round((c + 1) * cw))
    sub = a[y0:y1, x0:x1].copy()
    m = sub[..., 3] > 40
    lab, n = nd.label(nd.binary_dilation(m, iterations=5))
    if n == 0:
        raise SystemExit(f'pusta komórka r{r} c{c}')
    sz = nd.sum(m, lab, range(1, n + 1)); big = 1 + int(np.argmax(sz))
    ys, xs = np.where(lab == big)
    by0, by1, bx0, bx1 = ys.min() - 25, ys.max() + 26, xs.min() - 25, xs.max() + 26  # dodatkowe części (upuszczona broń) w pobliżu
    keep = np.zeros_like(m)
    for i in range(1, n + 1):
        yy, xx = np.where(lab == i)
        if i == big or (xx.min() >= bx0 and xx.max() <= bx1 and yy.min() >= by0 and yy.max() <= by1 and len(yy) > 400):
            keep |= lab == i
    sub[~keep, 3] = 0
    mm = sub[..., 3] > 40
    ys, xs = np.where(mm)
    yb = ys.max() + 1
    low = mm[int(yb - (yb - ys.min()) * .06):yb]
    fx = np.where(low)[1].mean() if low.any() else (xs.min() + xs.max()) / 2
    return sub, fx, yb

rows = []  # rows[r] = list of (img, ox, oy) – położenie lewego-górnego rogu względem stóp klatki 1
for r in range(8):
    fr = []
    ax = ay = None
    for c in range(cols):
        sub, fx, yb = cell(r, c)
        if c == 0:
            ax, ay = fx, yb
        fr.append((sub, fx, yb) if feet else sub)
    rows.append((fr, ax, ay))
# zakres zajmowany po przesunięciu
x_lo = y_lo = 1e9; x_hi = y_hi = -1e9
for fr, ax, ay in rows:
    for sub in fr:
        fx_, fy_ = ax, ay
        if feet: sub, fx_, fy_ = sub
        ys, xs = np.where(sub[..., 3] > 40)
        x_lo = min(x_lo, xs.min() - fx_); x_hi = max(x_hi, xs.max() + 1 - fx_)
        y_lo = min(y_lo, ys.min() - fy_); y_hi = max(y_hi, ys.max() + 1 - fy_)
fs0 = lambda f: f[0] if feet else f
h0 = np.median([ (lambda s: (np.where(s[..., 3] > 40)[0].max() - np.where(s[..., 3] > 40)[0].min() + 1))(fs0(fr[0])) for fr, _, _ in rows])
sc = (STAND_H if mode == 'stand' else STAND_H * CROUCH_K) / h0
half = max(-x_lo, x_hi) + 2
FW, FH = int(np.ceil(half * 2)), int(np.ceil(y_hi - y_lo)) + 4
ayc = -y_lo + 2  # linia stóp od góry (px arkusza)
ofw, ofh = int(round(FW * sc)), int(round(FH * sc))
for d, (fr, ax, ay) in zip(DIRS, rows):
    strip = Image.new('RGBA', (ofw * cols, ofh), (0, 0, 0, 0))
    for i, sub in enumerate(fr):
        cv = Image.new('RGBA', (FW, FH), (0, 0, 0, 0))
        fx_, fy_ = ax, ay
        if feet: sub, fx_, fy_ = sub
        ox = int(round(FW / 2 - fx_)); oy = int(round(ayc - fy_))
        cv.alpha_composite(Image.fromarray(sub), (max(ox, 0), max(oy, 0)), (max(-ox, 0), max(-oy, 0))) if ox >= 0 and oy >= 0 else cv.paste(Image.fromarray(sub), (ox, oy), Image.fromarray(sub))
        strip.paste(cv.resize((ofw, ofh), Image.LANCZOS), (i * ofw, 0))
    strip.save(os.path.join(out, f'{prefix}_{d}.webp'), quality=86, method=6)
meta = {'fw': ofw, 'fh': ofh, 'n': cols, 'ay': round(ayc * sc, 1)}
jp = os.path.join(out, 'anims.js')
db = {}
if os.path.exists(jp):
    db = json.loads(re.search(r'=(\{.*\});', open(jp).read(), re.S).group(1))
db[prefix] = meta
open(jp, 'w').write('window.ENEMY_ANIMS=' + json.dumps(db, sort_keys=True) + ';\n')
print(prefix, meta, 'sc=%.3f' % sc)
