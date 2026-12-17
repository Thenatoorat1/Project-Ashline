import numpy as np, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
F='/home/claude/fonts/'
rng=np.random.default_rng(7); random.seed(7)
W,H=2400,900
ORANGE=(214,88,34); DARK=(52,47,43); PAPER=(222,218,210)
def font(name,size,var=None):
    f=ImageFont.truetype(F+name,size)
    if var:
        try: f.set_variation_by_name(var)
        except Exception as e: print(e)
    return f
def noise(w,h,scale):
    n=rng.random((h//scale+2,w//scale+2))
    im=Image.fromarray((n*255).astype(np.uint8)).resize((w,h),Image.BICUBIC)
    return np.asarray(im).astype(np.float32)/255
def grunge_mask(w,h,amount=0.32):
    n=0.5*noise(w,h,3)+0.3*noise(w,h,11)+0.2*noise(w,h,40)
    m=(n>amount).astype(np.float32)
    # scratches
    s=Image.new('L',(w,h),255); d=ImageDraw.Draw(s)
    for _ in range(60):
        x=random.randint(0,w); y=random.randint(0,h); L=random.randint(40,260); a=random.uniform(-0.25,0.25)
        d.line([(x,y),(x+L*np.cos(a),y+L*np.sin(a))],fill=0,width=random.choice([1,2,2,3]))
    return m*np.asarray(s)/255
def build(mode):
    # text layer as mask
    txt=Image.new('L',(W,H),0); d=ImageDraw.Draw(txt)
    big=font('Oswald.ttf',430,'Bold')
    word='ASHLINE'
    # letter spacing
    x=170; y=230; sp=18
    for ch in word:
        d.text((x,y),ch,font=big,fill=255)
        x+=d.textlength(ch,font=big)+sp
    wordw=x-sp-170
    bb=txt.getbbox()
    # ash line cut through letters
    cut_y=bb[1]+int((bb[3]-bb[1])*0.60)
    d.rectangle([bb[0]-10,cut_y,bb[2]+10,cut_y+16],fill=0)
    g=grunge_mask(W,H,0.24)
    tm=np.asarray(txt).astype(np.float32)/255*g
    # orange line through the gap, extending past
    ol=Image.new('L',(W,H),0); od=ImageDraw.Draw(ol)
    od.polygon([(bb[0]-60,cut_y+3),(bb[2]+120,cut_y+3),(bb[2]+100,cut_y+13),(bb[0]-60,cut_y+13)],fill=255)
    om=np.asarray(ol).astype(np.float32)/255*grunge_mask(W,H,0.22)
    # underline bar
    ul=Image.new('L',(W,H),0); ud=ImageDraw.Draw(ul)
    uy=bb[3]+38
    ud.polygon([(bb[0],uy),(bb[2]-160,uy),(bb[2]-180,uy+16),(bb[0],uy+16)],fill=255)
    ud.polygon([(bb[2]-140,uy),(bb[2]-10,uy),(bb[2]-30,uy+16),(bb[2]-160,uy+16)],fill=255)
    um=np.asarray(ul).astype(np.float32)/255*grunge_mask(W,H,0.25)
    # top tab "PROJECT:"
    tab=Image.new('L',(W,H),0); td=ImageDraw.Draw(tab)
    ty0=bb[1]-130; ty1=bb[1]-40
    td.polygon([(bb[0]-30,ty0),(bb[0]+620,ty0),(bb[0]+690,ty1),(bb[0]-30,ty1)],fill=255)
    tabm=np.asarray(tab).astype(np.float32)/255*grunge_mask(W,H,0.2)
    tt=Image.new('L',(W,H),0); ttd=ImageDraw.Draw(tt)
    mono=font('ShareTechMono.ttf',64)
    s='PROJECT:'; xx=bb[0]+10
    for ch in s:
        ttd.text((xx,ty0+8),ch,font=mono,fill=255); xx+=ttd.textlength(ch,font=mono)+22
    ttm=np.asarray(tt).astype(np.float32)/255
    # orange slashes on tab right
    sl=Image.new('L',(W,H),0); sd=ImageDraw.Draw(sl)
    for i in range(3):
        sx=bb[0]+760+i*48
        sd.polygon([(sx+40,ty0+10),(sx+68,ty0+10),(sx+28,ty1-10),(sx,ty1-10)],fill=255)
    slm=np.asarray(sl).astype(np.float32)/255*grunge_mask(W,H,0.2)
    # tagline
    tg=Image.new('L',(W,H),0); tgd=ImageDraw.Draw(tg)
    s='TACTICAL · SURVIVAL · RPG'; xx=bb[0]+4
    for ch in s:
        tgd.text((xx,uy+44),ch,font=mono,fill=255); xx+=tgd.textlength(ch,font=mono)+27
    tgm=np.asarray(tg).astype(np.float32)/255
    if mode=='light': bgc=PAPER; tc=DARK; tabc=(70,64,58); tabt=(225,220,212)
    else: bgc=(24,22,20); tc=(214,206,192); tabc=(70,64,58); tabt=(225,220,212)
    out=np.zeros((H,W,4),np.float32)
    def comp(mask,col):
        a=mask[...,None]
        out[...,:3]=out[...,:3]*(1-a)+np.array(col)*a
        out[...,3]=np.maximum(out[...,3],mask*255)
    comp(tabm,tabc); comp(ttm*tabm.clip(0,1)+ttm*0,tabt); comp(slm,ORANGE)
    comp(tm,tc); comp(om,ORANGE); comp(um,ORANGE); comp(tgm,tc if mode=='light' else (160,150,138))
    im=Image.fromarray(out.clip(0,255).astype(np.uint8),'RGBA')
    bbox=im.getbbox(); pad=60
    im=im.crop((bbox[0]-pad,bbox[1]-pad,bbox[2]+pad,bbox[3]+pad))
    return im,bgc
import os; os.makedirs('logo',exist_ok=True)
for mode in ['light','dark']:
    im,bgc=build(mode)
    im.save(f'logo/ashline_logo_{mode}_transparent.png')
    bg=Image.new('RGBA',im.size,bgc+(255,))
    # paper texture
    n=(noise(im.width,im.height,2)*18-9)[...,None]
    arr=np.asarray(bg).astype(np.float32); arr[...,:3]+=n; bg=Image.fromarray(arr.clip(0,255).astype(np.uint8))
    bg.alpha_composite(im); bg.convert('RGB').save(f'logo/ashline_logo_{mode}.png')
    print(mode,im.size)
