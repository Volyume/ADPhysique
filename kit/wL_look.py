# close-ups of any video moment: python3 wL_look.py out.png '[["slug","seg",t,[dx,dy,dz],zoom,"L"|"R"|[x,y,z]],...]' (hand = follow that hand)
import sys,json,io,math,fcntl,os
from PIL import Image
o,L=sys.argv[1],json.loads(sys.argv[2]);sys.argv=['vrun.py','none']
exec(open('/home/claude/w/vrun.py').read().split("if __name__=='__main__':")[0].replace("mode,slugs=sys.argv[1],sys.argv[2:]","mode,slugs='none',[]"))
os.environ['LP_NUM_THREADS']='1';k=open('/home/claude/w/check.lock','w');fcntl.flock(k,fcntl.LOCK_EX);im=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);pg={}
    for s,q,t,d,z,tg in L:
        if s not in pg: pg[s]=openv(b,s);pg[s].evaluate('o=>vinit(o)',{'s':6,'a':3.7,'l':3.7,'m':6,'mot':3})
        u=pg[s].evaluate("""async([q,t,d,z,tg])=>{const K=await import('/v/kit.js');vshot(q,Math.round(t*30),['dark']);if(typeof tg==='string'){const g=K.out[tg].G;tg=[g.x,g.y,g.z]}const {ren,scene,cam}=DBG,T=cam.position.clone().set(...tg),k=46/z;cam.position.copy(T).add(T.clone().set(...d).normalize().multiplyScalar(k));cam.lookAt(T);cam.updateMatrixWorld();cam.updateProjectionMatrix();ren.render(scene,cam);const u=ren.domElement.toDataURL('image/png');vkey(q,0);return u}""",[q,t,d,z,tg])
        im.append(Image.open(io.BytesIO(D(u))).convert('RGB').resize((480,480)))
n=4;c=Image.new('RGB',(480*n,480*math.ceil(len(im)/n)))
for i,x in enumerate(im): c.paste(x,(480*(i%n),480*(i//n)))
c.save(o);os._exit(0)
