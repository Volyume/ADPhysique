# stills at chosen r: python3 wJ_look.py out.png '[["slug",r,[dx,dy,dz],zoom,[tx,ty,tz]|null],...]'
import sys,json,io,math,fcntl,os
from PIL import Image
out,L=sys.argv[1],json.loads(sys.argv[2]);sys.argv=['vrun.py','none']
src=open('/home/claude/w/vrun.py').read().split("if __name__=='__main__':")[0].replace("mode,slugs=sys.argv[1],sys.argv[2:]","mode,slugs='none',[]");exec(src)
os.environ['LP_NUM_THREADS']='1';k=open('/home/claude/w/check.lock','w');fcntl.flock(k,fcntl.LOCK_EX);im=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);pg={}
    for s,r,d,z,t in L:
        if s not in pg: pg[s]=openv(b,s)
        im.append(Image.open(io.BytesIO(D(pg[s].evaluate('([r,d,z,t])=>still(r,d,"dark",z,t)',[r,d,z,t])))).resize((480,480)))
n=4;c=Image.new('RGB',(480*n,480*math.ceil(len(im)/n)))
for i,x in enumerate(im): c.paste(x,(480*(i%n),480*(i//n)))
c.save(out)
os._exit(0)
