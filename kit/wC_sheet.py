import sys
from PIL import Image,ImageDraw
o,ids=sys.argv[1],sys.argv[2:]
W=Image.new('RGB',(2240,560*((len(ids)+1)//2)))
for i,s in enumerate(ids):
    im=Image.open(f'chk/r_{s}.jpg');ImageDraw.Draw(im).text((8,8),s,fill='white');W.paste(im,(1120*(i%2),560*(i//2)))
W.save(o)
