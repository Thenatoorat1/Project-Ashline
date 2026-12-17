# AI-upscale sprites/textures with Real-ESRGAN general x4v3 (ONNX), output at factor F (default 2)
import sys, numpy as np, onnxruntime as ort
from PIL import Image, ImageFilter
from scipy import ndimage as nd
sess=ort.InferenceSession(sys.argv[1]); F=float(sys.argv[2]); mode=sys.argv[3]; files=sys.argv[4:]
def sr(rgb):  # HxWx3 float 0..1 -> 4x
    x=rgb.transpose(2,0,1)[None].astype(np.float32)
    y=sess.run(None,{'x':x})[0][0].transpose(1,2,0)
    return np.clip(y,0,1)
for f in files:
    im=Image.open(f); out=f if len(sys.argv)<0 else f
    if mode=='tile':  # seamless texture: wrap pad
        a=np.asarray(im.convert('RGB')).astype(np.float32)/255; H,W=a.shape[:2]; p=16
        big=np.pad(a,((p,p),(p,p),(0,0)),mode='wrap'); y=sr(big)[4*p:4*(p+H),4*p:4*(p+W)]
        r=Image.fromarray((y*255+.5).astype(np.uint8)).resize((int(W*F),int(H*F)),Image.LANCZOS)
        r.save(f,quality=88,method=6); print(f,r.size); continue
    a=np.asarray(im.convert('RGBA')).astype(np.float32)/255; H,W=a.shape[:2]
    rgb,al=a[...,:3],a[...,3]
    # bleed colours into transparent area so edges don't get dark fringes
    solid=al>0.5
    if solid.any() and (~solid).any():
        _,(iy,ix)=nd.distance_transform_edt(~solid,return_indices=True); rgb=rgb[iy,ix]
    p=4
    rgbP=np.pad(rgb,((p,p),(p,p),(0,0)),mode='edge'); alP=np.pad(al,p)
    y=sr(rgbP)[4*p:4*(p+H),4*p:4*(p+W)]
    ya=sr(np.repeat(alP[...,None],3,2))[4*p:4*(p+H),4*p:4*(p+W)].mean(2)
    rgba=np.dstack([y,np.clip(ya,0,1)])
    r=Image.fromarray((rgba*255+.5).astype(np.uint8)).resize((round(W*F),round(H*F)),Image.LANCZOS)
    r.save(f,quality=90,method=6,alpha_quality=90); print(f,r.size)
