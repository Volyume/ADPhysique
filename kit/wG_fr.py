"""python3 wG_fr.py out.jpg slug '[[r,[dx,dy,dz],zoom,[tx,ty,tz] or null],...]' [cols]   frames at any r"""
import sys,json
o,slug,js=sys.argv[1:4];cols=int(sys.argv[4]) if len(sys.argv)>4 else 4;spec=json.loads(js);sys.argv=['vrun.py','none'];__name__='zz'
s_=open('/home/claude/w/vrun.py').read().replace("    g=b.new_page();g.on(","    g=b.new_page();g.route('**/v/kit.js',lambda rt:rt.fulfill(content_type='text/javascript',body=open('/home/claude/w/v/kit.js').read().replace('const W=864,H=864','const W=480,H=480').replace('mapSize.set(2048,2048)','mapSize.set(1024,1024)')));g.on(",1);exec(s_);import fcntl;os.environ['LP_NUM_THREADS']='1';_lk=open('/home/claude/w/check.lock','w');fcntl.flock(_lk,fcntl.LOCK_EX)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);fs=[];g=openv(b,slug)
    if isinstance(spec[0],str): print(g.evaluate(spec[0])); sys.exit()
    for j,(r,d,z,tg) in enumerate(spec):
        f=f'chk/_wG{os.getpid()}{j}.jpg';open(f,'wb').write(D(g.evaluate(f"still({r},{json.dumps(d)},'dark',{z},{json.dumps(tg)})")));fs.append(f)
    n=len(fs);c=min(cols,n)
    subprocess.run(['ffmpeg','-y','-loglevel','error']+sum([['-i',f] for f in fs],[])+(['-filter_complex',''.join(f'[{i}]' for i in range(n))+f'xstack=inputs={n}:fill=black:layout='+'|'.join(f'{(i%c)*480}_{(i//c)*480}' for i in range(n))] if n>1 else [])+[o],check=True);[os.remove(f) for f in fs]
