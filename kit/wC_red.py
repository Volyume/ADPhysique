"""python3 wC_red.py id.. -> chk/r_<id>.jpg : first-rep and mistake frames in full colour with the video's own cameras"""
import sys
ids=sys.argv[1:];sys.argv=['vrun.py','none']
exec(open('/home/claude/w/vrun.py').read().split("if __name__=='__main__'")[0])
from PIL import Image
os.nice(5)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for s in ids:
        try:
            g=openv(b,s);g.set_default_timeout(400000);g.evaluate('o=>vinit(o)',{'s':6,'a':3.7,'l':3.7,'m':6,'mot':3});im=[]
            for q,t in (('l',1.4),('m',2.4)):
                f=f'chk/_r{os.getpid()}.png';open(f,'wb').write(D(g.evaluate(f"vshot('{q}',{int(t*30)},['dark'])")[0]));im.append(Image.open(f).convert('RGB').resize((560,560)));os.remove(f)
            W=Image.new('RGB',(1120,560));W.paste(im[0],(0,0));W.paste(im[1],(560,0));W.save(f'chk/r_{s}.jpg');g.close();print(s,'ok',flush=True)
        except Exception as e: print(s,'FAILED',str(e)[:300],flush=True)
