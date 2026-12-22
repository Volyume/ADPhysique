import sys,os
from PIL import Image,ImageDraw
ids=sys.argv[2:];R=[]
for i in ids:
    if not os.path.exists(f"chk/v_{i}.png"): continue
    im=Image.open(f'chk/v_{i}.png').convert('RGB').resize((1000,500));c=Image.new('RGB',(1000,522));c.paste(im,(0,22));ImageDraw.Draw(c).text((4,4),i,fill='yellow');R.append(c)
n=(len(R)+1)//2;o=Image.new('RGB',(2000,522*n))
for k,c in enumerate(R): o.paste(c,(1000*(k%2),522*(k//2)))
o.save(sys.argv[1])
