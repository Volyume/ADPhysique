"""python3 sheet.py out.png id id ...  start+end from loop camera, plus end side view, 4 exercises per row, labelled"""
import sys
from PIL import Image,ImageDraw,ImageFont
o,ids=sys.argv[1],sys.argv[2:];S=250;C=3;F=ImageFont.truetype('Inter-SemiBold.ttf' if __import__('os').path.exists('Inter-SemiBold.ttf') else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
R=(len(ids)+C-1)//C;im=Image.new('RGB',(C*(S*3+8),R*(S+26)),'#555')
for n,i in enumerate(ids):
    a=Image.open(f'chk/{i}.png');x=(n%C)*(S*3+8);y=(n//C)*(S+26)
    for j,(u,v) in enumerate([(0,0),(2,0),(0,1)]): im.paste(a.crop((u*560,v*560,u*560+560,v*560+560)).resize((S,S),Image.LANCZOS),(x+j*S,y+26))
    ImageDraw.Draw(im).text((x+4,y+3),i,font=F,fill='white')
im.save(o)
