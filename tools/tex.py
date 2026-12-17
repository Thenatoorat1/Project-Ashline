import numpy as np
from PIL import Image, ImageDraw, ImageFilter
rng=np.random.default_rng(3)
S=512
def wnoise(cells):
    g=rng.random((cells,cells))
    g=np.tile(g,(3,3))
    im=Image.fromarray((g*255).astype(np.uint8)).resize((S*3,S*3),Image.BICUBIC)
    a=np.asarray(im).astype(np.float32)/255
    return a[S:2*S,S:2*S]
def fbm(oct=[(4,.35),(8,.25),(16,.2),(32,.12),(96,.08)]):
    return sum(w*wnoise(c) for c,w in oct)
def cracks(n,width,col):
    im=Image.new('L',(S,S),0); d=ImageDraw.Draw(im)
    for _ in range(n):
        x,y=rng.random(2)*S; a=rng.random()*6.28
        for k in range(rng.integers(6,18)):
            a+=rng.normal(0,0.3); L=rng.integers(6,22)
            nx,ny=x+L*np.cos(a),y+L*np.sin(a)
            for ox in(-S,0,S):
                for oy in(-S,0,S):
                    d.line([(x+ox,y+oy),(nx+ox,ny+oy)],fill=col,width=width)
            x,y=nx%S,ny%S
    return np.asarray(im.filter(ImageFilter.GaussianBlur(0.6))).astype(np.float32)/255
def make(base,var,ncr,crk,speck,name):
    n=fbm()
    img=np.array(base,np.float32)[None,None,:]*(1+(n[...,None]-0.5)*var)
    fine=rng.random((S,S))[...,None]
    img*= (1+(fine-0.5)*speck)
    c=cracks(ncr,1,255)
    img*= (1-c[...,None]*crk)
    # pebbles
    pb=Image.new('L',(S,S),0); pd=ImageDraw.Draw(pb)
    for _ in range(int(speck*900)):
        x,y=rng.random(2)*S; r=rng.random()*2.2+0.6
        pd.ellipse([x-r,y-r,x+r,y+r],fill=int(rng.integers(60,255)))
    p=np.asarray(pb).astype(np.float32)[...,None]/255
    img=img*(1-p*0.35)+ (img*1.35)*p*0.0 + p*0
    Image.fromarray(img.clip(0,255).astype(np.uint8)).save(f'game/assets/tex_{name}.webp',quality=85)
make((140,122,98),0.3,60,0.4,0.25,'dirt')
make((74,71,68),0.22,45,0.5,0.18,'asphalt')
make((132,124,110),0.25,10,0.3,0.6,'gravel')
make((128,112,72),0.35,20,0.3,0.35,'grass')
make((92,84,78),0.3,40,0.35,0.3,'ash')
