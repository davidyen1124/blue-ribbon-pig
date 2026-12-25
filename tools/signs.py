# Hand-lettered signs for the stall → art/tex/*.png     uv run -q --python 3.12 --with pillow --with numpy python tools/signs.py
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import numpy as np,random
F='art/fonts/';rnd=random.Random(4)
def font(n,s,w=None):
    f=ImageFont.truetype(F+n+'.ttf',s)
    if w:
        f.set_variation_by_axes([w])
    return f
def paper(w,h,c,dirt=10,stain=True):
    r=np.random.default_rng(w*7+h);n=r.normal(0,1,(h,w));big=np.asarray(Image.fromarray(((r.random((h//40+2,w//40+2)))*255).astype('uint8')).resize((w,h),Image.BICUBIC),float)/255-.5
    a=np.zeros((h,w,3))+np.array(c);a+=n[...,None]*3;a+=big[...,None]*dirt*2
    if stain:
        e=np.minimum.reduce([np.arange(w)[None].repeat(h,0),np.arange(w)[::-1][None].repeat(h,0),np.arange(h)[:,None].repeat(w,1),np.arange(h)[::-1][:,None].repeat(w,1)]);a-=np.exp(-e/18.)[...,None]*np.array([18,24,34])
    return Image.fromarray(a.clip(0,255).astype('uint8'))
def write(im,x,y,t,f,c,jit=0,sp=0,stroke=0,sc=None):
    d=ImageDraw.Draw(im);W=sum(f.getlength(ch)+sp for ch in t)-sp;px=x-W/2
    for ch in t:
        d.text((px,y+rnd.uniform(-jit,jit)),ch,font=f,fill=c,anchor='lm',stroke_width=stroke,stroke_fill=sc or c);px+=f.getlength(ch)+sp
def marker(im):  # felt pen: slightly uneven edge
    return im.filter(ImageFilter.GaussianBlur(.7))
# the lightbox
b=paper(2048,366,(255,238,170),6,False);d=ImageDraw.Draw(b);d.rectangle([0,0,2047,365],outline=(196,30,24),width=26);d.rectangle([40,40,2007,325],outline=(196,30,24),width=5)
write(b,880,178,'隔壁肉攤',font('goround',232,900),(200,24,20),0,40)
write(b,1770,118,'溫體現切',font('goround',82,900),(20,70,150),0,8);write(b,1770,236,'童叟無欺',font('goround',82,900),(20,70,150),0,8)
write(b,186,118,'三代',font('goround',88,900),(20,70,150),0,8);write(b,186,236,'老店',font('goround',88,900),(20,70,150),0,8);b.save('art/tex/board.png')
card=(206,170,118)
s=paper(900,640,card,16);write(s,450,240,'今日缺貨',font('iansui',200),(170,22,18),8,4,5);write(s,450,470,'明天也是',font('iansui',110),(40,30,26),6,6,2);marker(s).save('art/tex/sign-1.png')
s=paper(900,640,card,16);write(s,450,220,'徵貨源',font('iansui',210),(26,40,120),8,10,5);write(s,450,460,'意者請把手舉高',font('iansui',112),(40,30,26),6,4,2);marker(s).save('art/tex/sign-2.png')
for i,(n,k) in enumerate([('香腸','52 公分'),('貢丸','88 公分'),('肉鬆','61 公分'),('豬血糕','70 公分'),('阿排','（保留）')]):
    s=paper(300,440,(236,216,170),10);d=ImageDraw.Draw(s);d.ellipse([128,28,172,72],fill=(120,84,50));d.ellipse([137,37,163,63],fill=(60,40,26))
    f=font('iansui',118 if len(n)<3 else 88);write(s,150,190,n,f,(30,26,30),4,2,2);write(s,150,320,k,font('iansui',58),(170,22,18),3,0,1);marker(s).save(f'art/tex/tag-{i+1}.png')
# calendar with the measuring days marked
c=paper(700,1000,(250,246,234),5);d=ImageDraw.Draw(c);d.rectangle([0,0,700,190],fill=(196,30,24));write(c,350,98,'十二月',font('goround',120,900),(255,240,200),0,14)
for i,w in enumerate('日一二三四五六'):write(c,70+i*93,240,w,font('goround',44,700),(196,30,24) if i in(0,6) else (50,50,60))
for n in range(1,32):
    i=(n+1)%7;r=(n+1)//7;x=70+i*93;y=320+r*122;write(c,x,y,str(n),font('goround',52,700),(196,30,24) if i in(0,6) else (50,50,60))
    if n==25:d.ellipse([x-44,y-42,x+44,y+42],outline=(200,24,20),width=6);write(c,x-6,y+74,'量腰圍',font('iansui',46),(26,40,120),2,0,1)
c.save('art/tex/calendar.png')
sh=Image.new('RGB',(2048,1500),(90,90,90));sh.paste(b,(0,0));y=390
for i,f in enumerate(['sign-1','sign-2']):sh.paste(Image.open(f'art/tex/{f}.png').resize((640,455)),(i*660,y))
for i in range(5):sh.paste(Image.open(f'art/tex/tag-{i+1}.png'),(i*320,y+480))
sh.paste(Image.open('art/tex/calendar.png').resize((420,600)),(1580,y));sh.save('.local/signs.png')
