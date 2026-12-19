#!/usr/bin/env python3
"""OSM (GeoJSON z overpass-turbo) -> mapa Ashline (game/maps/<nazwa>.json).

Użycie: python3 tools/osm_to_map.py data/osm/rynek_nowy_sacz.geojson game/maps/rynek.json

Dane: (c) współtwórcy OpenStreetMap, licencja ODbL. Mapa jest pochodną bazy danych – patrz NOTICE-OSM.md.
Kroki: rzut na metry wokół ratusza -> obrót tak, by ściany budynków leżały równolegle do siatki ->
raster 3 m/kafel (teren, strefy) -> budynki pokryte kwadratowymi modułami 4/3/2/1 kafli -> rozstawienie rekwizytów.
"""
import json, math, random, sys
from collections import deque

M = 2.0            # metrów na kafel (kafel ≈ 2 m, żeby Ranger nie był olbrzymem przy budynkach)
N = 80             # rozmiar mapy w kaflach (160 m)
src, dst = sys.argv[1], sys.argv[2]
fs = json.load(open(src, encoding='utf-8'))['features']

# ---------- rzut ----------
def centroid(ring):
    xs = [p[0] for p in ring]; ys = [p[1] for p in ring]
    return sum(xs) / len(xs), sum(ys) / len(ys)
town = next(f for f in fs if f['properties'].get('amenity') == 'townhall' and f['geometry']['type'] == 'Polygon')
lon0, lat0 = centroid(town['geometry']['coordinates'][0])
KX = 111320 * math.cos(math.radians(lat0)); KY = 110574
def mproj(p): return ((p[0] - lon0) * KX, (p[1] - lat0) * KY)   # E, N w metrach

# dominująca orientacja ścian budynków (mod 90°)
sx = sy = 0.0
for f in fs:
    if f['properties'].get('building') and f['geometry']['type'] == 'Polygon':
        r = [mproj(p) for p in f['geometry']['coordinates'][0]]
        for a, b in zip(r, r[1:]):
            L = math.hypot(b[0] - a[0], b[1] - a[1]); th = math.atan2(b[1] - a[1], b[0] - a[0])
            sx += L * math.cos(4 * th); sy += L * math.sin(4 * th)
ROT = math.atan2(sy, sx) / 4          # kąt, o który ściany są obrócone względem osi E
c, s = math.cos(-ROT), math.sin(-ROT)
def tile(p):
    e, n = mproj(p); u = e * c - n * s; v = e * s + n * c   # po obrocie ściany równoległe do osi
    # x = wschód (po obrocie), y = południe
    return (u / M + N / 2, -v / M + N / 2)

def inside(pt, ring):
    x, y = pt; ins = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: ins = not ins
    return ins
def dseg(p, a, b):
    ax, ay = a; bx, by = b; dx, dy = bx - ax, by - ay; L = dx * dx + dy * dy
    t = 0 if L == 0 else max(0, min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / L))
    return math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy)

# ---------- raster terenu ----------
DIRT, ASPH, GRAV, GRASS, ASH = range(5)
ground = [[DIRT] * N for _ in range(N)]
zone = [[0] * N for _ in range(N)]   # 0 obrzeża 1 starówka 2 Rynek 3 ulice 4 zieleń 5 parking
ZN = ['Obrzeża', 'Starówka', 'Rynek', 'Ulice', 'Planty i zieleń', 'Parking']
ctr = (N / 2, N / 2)
for y in range(N):
    for x in range(N):
        if math.hypot(x + .5 - ctr[0], y + .5 - ctr[1]) < 39: zone[y][x] = 1
bld = []   # (ring_tiles, props)
for f in fs:
    p = f['properties']; g = f['geometry']
    if g['type'] == 'Polygon':
        ring = [tile(q) for q in g['coordinates'][0]]
        if p.get('building'): bld.append((ring, p)); continue
        t = None
        if p.get('landuse') in ('grass', 'meadow', 'forest') or p.get('natural') in ('wood', 'scrub') or p.get('leisure') in ('garden', 'park'): t = (GRASS, 4)
        elif p.get('amenity') == 'parking': t = (ASPH, 5)
        elif p.get('leisure') in ('pitch', 'playground', 'outdoor_seating'): t = (GRAV, 4)
        if t:
            for y in range(N):
                for x in range(N):
                    if inside((x + .5, y + .5), ring): ground[y][x], zone[y][x] = t
roads = []
WIDM = {'tertiary': (7, ASPH), 'secondary': (8, ASPH), 'residential': (5.5, ASPH), 'living_street': (5, ASPH), 'service': (3.5, ASPH),
        'pedestrian': (6, GRAV), 'footway': (2, GRAV), 'steps': (2, GRAV), 'path': (1.8, GRAV), 'cycleway': (2, GRAV)}
WID = {k: (max(1.4, w / M), t) for k, (w, t) in WIDM.items()}   # szerokość w kaflach (min. 1,4, by chodnik był ciągły na siatce)
for f in fs:
    p = f['properties']
    if f['geometry']['type'] == 'LineString' and p.get('highway') in WID:
        roads.append(([tile(q) for q in f['geometry']['coordinates']], p['highway']))
for order in (GRAV, ASPH):    # najpierw chodniki/deptaki, jezdnie na wierzchu
    for line, hw in roads:
        w, t = WID[hw]
        if t != order: continue
        for y in range(N):
            for x in range(N):
                d = min(dseg((x + .5, y + .5), a, b) for a, b in zip(line, line[1:]))
                if d <= w / 2:
                    ground[y][x] = t
                    if t == ASPH: zone[y][x] = 3
# ---------- budynki ----------
occ = [[False] * N for _ in range(N)]
bl = []
for ring, p in bld:
    tiles = {(x, y) for y in range(N) for x in range(N) if inside((x + .5, y + .5), ring)}
    cx, cy = centroid(ring)
    if not tiles and 0 <= int(cx) < N and 0 <= int(cy) < N and p.get('building') not in ('outbuilding', 'shed', 'toilets'):
        area = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:]))) / 2
        if area > 0.9: tiles = {(int(cx), int(cy))}
    if not tiles: continue
    nm = p.get('name', ''); kind = 'kam'
    if p.get('amenity') == 'townhall': kind = 'ratusz'
    elif p.get('building') in ('church', 'chapel') or p.get('amenity') == 'place_of_worship': kind = 'kosciol'
    lv = int(p['building:levels']) if str(p.get('building:levels', '')).isdigit() else None
    dist = math.hypot(cx - ctr[0], cy - ctr[1])
    if lv is None: lv = 2
    if p.get('levels_forced') is None and lv >= 3: lv = 2   # kamienice mają 2 piętra
    if p.get('building') in ('outbuilding', 'shed', 'service', 'toilets', 'shelter'): lv = 1
    lv = max(1, min(4, lv))
    if kind == 'ratusz': lv = 3
    if kind == 'kosciol': lv = 3
    bl.append(dict(name=nm, kind=kind, lv=lv, tiles=tiles, c=(cx, cy), n=len(bl)))
    for x, y in tiles: occ[y][x] = True
    for x, y in tiles: ground[y][x] = ASH
# pokrycie kwadratami
mods = []
for b in bl:
    left = set(b['tiles']); ms = []
    for y, x in sorted((y, x) for x, y in left):
        pass
    for fp in (4, 3, 2, 1):
        for y, x in sorted((y, x) for x, y in list(left)):
            sq = {(x + i, y + j) for i in range(fp) for j in range(fp)}
            if sq <= left:
                ms.append([x, y, fp]); left -= sq
    b['mods'] = ms
    for x, y, fp in ms: mods.append((b, x, y, fp))
    # moduł z wieżą
    if b['kind'] in ('ratusz', 'kosciol'):
        best = min(ms, key=lambda m: math.hypot(m[0] + m[2] / 2 - b['c'][0], m[1] + m[2] / 2 - b['c'][1]) - m[2] * .6)
        best.append(1)
# ---------- Rynek: płyta (zalew od ratusza) ----------
tb = next(b for b in bl if b['kind'] == 'ratusz')
q = deque(); seen = set()
for x, y in tb['tiles']:
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        n = (x + dx, y + dy)
        if 0 <= n[0] < N and 0 <= n[1] < N and not occ[n[1]][n[0]] and n not in seen: seen.add(n); q.append(n)
while q:
    x, y = q.popleft()
    if ground[y][x] == ASPH or ground[y][x] == GRASS: continue
    if abs(x + .5 - tb['c'][0]) > 29 or abs(y + .5 - tb['c'][1]) > 29: continue
    ground[y][x] = GRAV; zone[y][x] = 2
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        n = (x + dx, y + dy)
        if 0 <= n[0] < N and 0 <= n[1] < N and not occ[n[1]][n[0]] and n not in seen: seen.add(n); q.append(n)
for b in bl:
    for x, y in b['tiles']: zone[y][x] = 1 if zone[y][x] != 2 else 2
# ---------- rekwizyty ----------
rnd = random.Random(1897)
FP = dict(stall_a=2, sedan=2, pickup=2, crates_barrels=2, sandbags=2, tarp_crates=2, tent=3, generator=2, concrete_fence=2, barrier=2,
          campfire=1, floodlight=1, tree=1, rocks=1, ruin_pillar=1, ruin_wall=2, map_table=1, bush0=1, bush1=1, bush2=1, fence_scrap=2, tank=3)
props = []; taken = [[False] * N for _ in range(N)]
for y in range(N):
    for x in range(N):
        if occ[y][x]: taken[y][x] = True
def put(name, x, y, d=None):
    fp = FP.get(name, 1)
    if x < 1 or y < 1 or x + fp > N - 1 or y + fp > N - 1: return False
    for j in range(fp):
        for i in range(fp):
            if taken[y + j][x + i]: return False
    for j in range(-1, fp + 1):   # nie zamykaj przejść – zostaw margines od budynków
        for i in range(-1, fp + 1):
            xx, yy = x + i, y + j
            if 0 <= xx < N and 0 <= yy < N and occ[yy][xx] and fp > 1: return False
    for j in range(fp):
        for i in range(fp): taken[y + j][x + i] = True
    props.append(dict(n=name, x=x, y=y, d=rnd.randrange(4) if d is None else d)); return True
def scatter(name, want, test, tries=4000):
    k = 0
    for _ in range(tries):
        if k >= want: break
        x, y = rnd.randrange(N), rnd.randrange(N)
        if test(x, y) and put(name, x, y): k += 1
    return k
cx0, cy0 = int(tb['c'][0]), int(tb['c'][1])
rynek = lambda x, y: zone[y][x] == 2 and math.hypot(x - cx0, y - cy0) > 12
# strażnicy: wyciągamy start dla gracza po południowej stronie ratusza
scatter('stall_a', 10, rynek); scatter('sedan', 5, rynek); scatter('pickup', 3, rynek)
scatter('crates_barrels', 5, rynek); scatter('sandbags', 7, lambda x, y: zone[y][x] == 2 and 6 < math.hypot(x - cx0, y - cy0) < 18)
scatter('tarp_crates', 3, rynek); scatter('tent', 2, rynek); scatter('generator', 2, rynek)
scatter('campfire', 1, lambda x, y: zone[y][x] == 2 and 8 < math.hypot(x - cx0, y - cy0) < 18)
scatter('floodlight', 5, lambda x, y: zone[y][x] == 2); scatter('map_table', 1, rynek); scatter('ruin_pillar', 6, lambda x, y: zone[y][x] == 2)
scatter('tree', 8, lambda x, y: zone[y][x] == 2 and math.hypot(x - cx0, y - cy0) > 10)
road = lambda x, y: zone[y][x] == 3 and ground[y][x] == ASPH
scatter('sedan', 10, road); scatter('pickup', 5, road); scatter('concrete_fence', 9, road); scatter('barrier', 4, road)
scatter('ruin_wall', 6, lambda x, y: zone[y][x] == 1 and ground[y][x] != ASPH)
green = lambda x, y: ground[y][x] == GRASS
scatter('tree', 40, green, 8000); scatter('bush0', 14, green); scatter('bush1', 14, green); scatter('bush2', 10, green); scatter('rocks', 8, green)
scatter('tree', 14, lambda x, y: zone[y][x] == 0 and ground[y][x] == DIRT); scatter('rocks', 10, lambda x, y: zone[y][x] == 0)
# łup (kolejność = ważność) + start
LOOT = ['wood_crate', 'metal_case', 'loot_chest', 'backpack', 'radio', 'lantern', 'toolkit']
k = 0
for n in LOOT:
    for _ in range(3000):
        x, y = rnd.randrange(N), rnd.randrange(N)
        if zone[y][x] in (1, 2, 3) and not taken[y][x] and ground[y][x] != GRASS and math.hypot(x - cx0, y - cy0) < 36 and not occ[y][x]:
            taken[y][x] = True; props.append(dict(n=n, x=x, y=y, d=rnd.randrange(4))); break
# start: wolny kafel na Rynku najbliżej południowo-wschodniej strony ratusza
cand = [(math.hypot(x - cx0 - 12, y - cy0 - 15), x, y) for y in range(N) for x in range(N) if zone[y][x] == 2 and not taken[y][x]]
start = min(cand)[1:] if cand else (N // 2, N // 2 + 10)
out = dict(name='Rynek – Nowy Sącz', N=N, M=M, rot_deg=round(math.degrees(ROT), 1), origin=[lat0, lon0],
           attribution='© współtwórcy OpenStreetMap (ODbL)', zones=ZN,
           ground=[''.join(map(str, r)) for r in ground], zone=[''.join(map(str, r)) for r in zone],
           buildings=[dict(name=b['name'], kind=b['kind'], lv=b['lv'], mods=b['mods']) for b in bl],
           props=props, start=list(start), town=[round(tb['c'][0], 1), round(tb['c'][1], 1)])
json.dump(out, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('obrót %.1f°, budynków %d, modułów %d, rekwizytów %d, start %s, ratusz %s' % (math.degrees(ROT), len(bl), len(mods), len(props), start, out['town']))
