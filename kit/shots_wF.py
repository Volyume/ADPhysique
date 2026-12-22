"""python3 shots_wF.py out.png slug '[[seg,t,[dx,dy,dz],zoom,[tx,ty,tz]],...]'  close-ups of any moment of the video"""
import sys,json;args=sys.argv[1:];sys.argv=['vrun.py','none']
exec(open('/home/claude/w/vrun.py').read().split("if __name__=='__main__'")[0])
os.nice(10);o,slug,js=args
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=openv(b,slug);g.evaluate('o=>vinit(o)',{'s':6,'a':3.7,'l':3.7,'m':6,'mot':3});fs=[]
    for i,(q,t,d,z,tg) in enumerate(json.loads(js)):
        u=g.evaluate("""([q,t,d,z,tg])=>{vshot(q,Math.round(t*30),['dark']);const {ren,scene,cam}=DBG,T=cam.position.clone().set(...tg),k=46/z;cam.position.copy(T).add(T.clone().set(...d).normalize().multiplyScalar(k));cam.lookAt(T);cam.updateMatrixWorld();cam.updateProjectionMatrix();ren.render(scene,cam);const u=ren.domElement.toDataURL('image/png');vkey(q,0);return u}""",[q,t,d,z,tg])
        f=f'chk/_z{os.getpid()}{i}.png';open(f,'wb').write(D(u));fs.append(f)
    n=len(fs);c=min(4,n);r=-(-n//c)
    subprocess.run(['ffmpeg','-y','-loglevel','error']+sum([['-i',f] for f in fs],[])+['-filter_complex',''.join(f'[{i}]scale=480:-1[a{i}];' for i in range(n))+(''.join(f'[a{i}]' for i in range(n))+f'xstack=inputs={n}:layout='+'|'.join(f'{(i%c)*480}_{(i//c)*480}' for i in range(n))+':fill=black' if n>1 else '[a0]null'),o],check=True);[os.remove(f) for f in fs]
