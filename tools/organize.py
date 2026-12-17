import json, os
from PIL import Image
os.makedirs('game/assets/props',exist_ok=True)
out={}
DIRS=['NW','NE','SE','SW']  # cyclic order
def save(name, quad, f):
    im=Image.open('cut/'+f)
    out.setdefault(name,{})[quad]=(im.width,im.height)
    im.save(f'game/assets/props/{name}_{quad}.webp',quality=88,method=6)
# Sheet A
A=json.load(open('cut/A.json'))
namesA=[['sedan','pickup','trailer'],['checkpoint','crates_barrels','busstop_a'],['sandbags','watchtower_a','fence_scrap']]
for m in A:
    cx=m['x']+m['w']/2; cy=m['y']+m['h']/2
    col=int(cx//483); row=0 if cy<350 else (1 if cy<710 else 2)
    px=col*483; right=(cx-px)>241
    top= (cy< [175,530,890][row])
    quad=('NE' if right else 'NW') if top else ('SE' if right else 'SW')
    save(namesA[row][col],quad,m['f'])
# Sheet B
B=json.load(open('cut/B.json'))
L=['tent','watchtower_b','quonset','dish','barrier','tarp_crates','campfire']
R=['bunker','guardhouse','generator','tank','busstop_b','concrete_fence','floodlight']
order=['NW','NE','SW','SE']
rows={}
for m in B:
    cx=m['x']+m['w']/2; cy=m['y']+m['h']/2
    C0=[65,215,365,500,630,748,858,965]; r=min(range(8),key=lambda i:abs(C0[i]-cy))
    if r==7:
        if cx<460: key=('tree',)
        elif cx<880: key=('bush',)
        else: key=('rocks',)
    else:
        key=((L if cx<768 else R)[r],)
    rows.setdefault(key[0],[]).append((cx,m['f']))
for k,v in rows.items():
    v.sort()
    for i,(cx,f) in enumerate(v):
        if k=='bush': save(f'bush{i}','NW',f); continue
        save(k,order[i],f)
# Sheet C items
C=json.load(open('cut/C.json'))
ry=[0,125,265,375,490,635,745,870,1024]
grid=[['crossbow','quiver','climb_pick'],['backpack','toolkit','radio'],['rope','lantern','shovel'],['metal_case','wood_crate','loot_chest'],['tripod','map_table','map_board'],['trap','ruin_arch','ruin_pillar'],['gravestone','ruin_wall','crystal'],['stall_a','stall_b','sarcophagus']]
want={'backpack','toolkit','radio','lantern','metal_case','wood_crate','loot_chest','map_table','ruin_wall','ruin_pillar','ruin_arch','trap','stall_a'}
cr={}
for m in C:
    cx=m['x']+m['w']/2; cy=m['y']+m['h']/2
    r=max(i for i in range(8) if cy>=ry[i])
    c=0 if cx<555 else (1 if cx<1000 else 2)
    n=grid[r][c]
    if n in want: cr.setdefault(n,[]).append((cx,m['f']))
for k,v in cr.items():
    v.sort()
    for i,(cx,f) in enumerate(v[:4]): save(k,order[i],f)
for n in ['idle','walk','aim','crouch','ready']:
    Image.open(f'cut/ranger/ranger_{n}.png').save(f'game/assets/ranger_{n}.webp',quality=90,method=6)
json.dump(out,open('game/assets/props.json','w'),indent=0)
print({k:len(v) for k,v in out.items()})
