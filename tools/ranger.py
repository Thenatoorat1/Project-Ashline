import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
im=Image.open('src/37f8a97b-D3A048E5-6F7A-4C96-A36B-2065E1E7D633.png').convert('RGB')
boxes={'idle':(420,470,560,748),'aim':(595,470,840,748),'walk':(830,470,1012,748),'crouch':(1040,470,1215,748),'ready':(1250,470,1437,748)}
import os; os.makedirs('cut/ranger',exist_ok=True)
for k,b in boxes.items():
    a=np.asarray(im.crop(b)).astype(np.int32)
    mx=a.max(2); mn=a.min(2); sat=mx-mn; val=a.mean(2)
    bg=(sat<30)&(val>150)
    # flood from edges
    H=bg.shape[0]
    bg[H-22:]|=(sat[H-22:]<24)&(val[H-22:]>90)
    lab,n=nd.label(bg)
    sz=nd.sum(bg,lab,range(1,n+1))
    edge=set(np.unique(np.concatenate([lab[0],lab[:,0],lab[:,-1],lab[-1]])))-{0}
    big=set((np.where(sz>40)[0]+1).tolist())
    bgc=np.isin(lab,list(edge|big))
    fg=~bgc
    # cut debris below: ground region bottom 14px -> only keep where connected to body
    fg=nd.binary_opening(fg,iterations=1)
    lab2,n2=nd.label(fg)
    sizes=nd.sum(fg,lab2,range(1,n2+1))
    keep=np.argmax(sizes)+1
    body=lab2==keep
    # remove ground strip: rows below feet that are wide debris - leave
    al=Image.fromarray((body*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))
    out=Image.fromarray(a.astype(np.uint8)).convert('RGBA'); out.putalpha(al)
    bb=out.getbbox(); out=out.crop(bb)
    out.save(f'cut/ranger/ranger_{k}.png'); print(k,out.size)
