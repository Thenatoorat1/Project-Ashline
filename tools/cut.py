import sys, json, numpy as np
from PIL import Image
from scipy import ndimage as nd
src, outdir, prefix = sys.argv[1], sys.argv[2], sys.argv[3]
minarea = int(sys.argv[4]) if len(sys.argv)>4 else 1500
import os; os.makedirs(outdir, exist_ok=True)
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
R,G,B = im[...,0],im[...,1],im[...,2]
# magenta-ness: high R and B, low G
mag = np.minimum(R,B) - G
key = (mag > 90) & (np.abs(R-B) < 90)
soft = np.clip((mag - 40)/ (90-40), 0, 1)  # 0..1 magenta
alpha = 1 - soft
alpha[key] = 0
mask = alpha > 0.5
# remove thin lines: opening
OPEN=int(sys.argv[5]) if len(sys.argv)>5 else 1
mask_o = nd.binary_opening(mask, structure=np.ones((5,5))) if OPEN else nd.binary_opening(mask, structure=np.ones((2,2)))
# erase label tags / titles: dark, low-saturation, rectangular blobs
l0,n0=nd.label(mask_o)
for i,sl in enumerate(nd.find_objects(l0)):
    ys,xs=sl; h=ys.stop-ys.start; w=xs.stop-xs.start
    c=(l0[sl]==i+1)
    px=im[sl][c]
    mx=px.max(1); mn=px.min(1)
    sat=(mx-mn).mean(); val=mx.mean()
    fill=c.sum()/(w*h)
    if h<=40 and fill>0.6 and sat<40 and (w/h)>1.4:
        mask_o[sl][c]=False; mask[sl][c]=False; alpha[sl][c]=0

lab, n = nd.label(nd.binary_dilation(mask_o, iterations=3))
objs = nd.find_objects(lab)
res=[]
for i,sl in enumerate(objs):
    ys,xs = sl
    h=ys.stop-ys.start; w=xs.stop-xs.start
    comp = (lab[sl]==i+1)&mask[sl]
    area = comp.sum()
    if area < minarea: continue
    fill = area/(w*h)
    if fill < 0.12: continue
    res.append((ys.start,xs.start,ys.stop,xs.stop,area))
# despill: pull magenta excess (min(R,B)-G) back toward G
out = im.copy()
m = np.clip(np.minimum(R,B)-G,0,None)
edge = nd.binary_dilation(alpha<0.99, iterations=4) | (alpha<0.99)
f = np.where(edge, 1.0, 0.75)
out[...,0] = R - m*f
out[...,2] = B - m*f
rgba = np.dstack([out, alpha*255]).clip(0,255).astype(np.uint8)
res.sort(key=lambda r:(r[0]//60, r[1]))
meta=[]
for k,(y0,x0,y1,x1,a) in enumerate(res):
    pad=2
    y0=max(0,y0-pad);x0=max(0,x0-pad);y1=min(im.shape[0],y1+pad);x1=min(im.shape[1],x1+pad)
    sub = rgba[y0:y1,x0:x1].copy()
    # keep only this component (zero alpha outside the component's dilated mask)
    m = nd.binary_dilation(lab[y0:y1,x0:x1]>0, iterations=1)
    sub[...,3] = np.where(m, sub[...,3], 0)
    fn=f"{prefix}_{k:03d}.png"
    Image.fromarray(sub).save(os.path.join(outdir,fn))
    meta.append(dict(f=fn,x=int(x0),y=int(y0),w=int(x1-x0),h=int(y1-y0)))
json.dump(meta, open(os.path.join(outdir,prefix+'.json'),'w'))
print(len(meta))
