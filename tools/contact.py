import sys,json
from PIL import Image, ImageDraw
pre=sys.argv[1]; meta=json.load(open(f'cut/{pre}.json'))
cols=10; cw=150; ch=150
rows=(len(meta)+cols-1)//cols
sheet=Image.new('RGB',(cols*cw,rows*ch),(60,120,60))
d=ImageDraw.Draw(sheet)
for i,m in enumerate(meta):
    im=Image.open('cut/'+m['f']); im.thumbnail((cw-6,ch-20))
    x=(i%cols)*cw; y=(i//cols)*ch
    sheet.paste(im,(x+3,y+16),im); d.text((x+3,y+2),f"{i} {m['w']}x{m['h']}",fill=(255,255,0))
sheet.save(f'cut/_sheet_{pre}.png')
