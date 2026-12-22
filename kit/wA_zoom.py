"""python3 wA_zoom.py out.png '[["slug","s|a|l|m",sec,[dir],zoom,[target]],...]' close-ups in a given video state"""
import sys,json
o,spec=sys.argv[1],json.loads(sys.argv[2]);sys.argv=['vrun.py','none'];__name__='zz'
s_=open('/home/claude/w/vrun.py').read().replace("    g=b.new_page();g.on(","    g=b.new_page();g.route('**/v/kit.js',lambda rt:rt.fulfill(content_type='text/javascript',body=open('/home/claude/w/v/kit.js').read().replace('const W=864,H=864','const W=640,H=640').replace('mapSize.set(2048,2048)','mapSize.set(1024,1024)')));g.on(",1);exec(s_);os.nice(10);import fcntl;os.environ['LP_NUM_THREADS']='1';_lk=open('/home/claude/w/check.lock','w');fcntl.flock(_lk,fcntl.LOCK_EX)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);fs=[];last=None
    for j,(slug,q,t,d,z,tg) in enumerate(spec):
        if slug!=last:
            if last: g.close()
            g=openv(b,slug);g.evaluate('o=>vinit(o)',{'s':6,'a':3.7,'l':3.7,'m':6,'mot':3});last=slug
        g.evaluate(f"vkey('{q}',0)");r=g.evaluate(f"(()=>{{vshot('{q}',{int(t*30)},['dark']);return still(vstate('{q}',{t}).r,{json.dumps(d)},'dark',{z},{json.dumps(tg)})}})()")
        f=f'chk/_wAz{os.getpid()}{j}.jpg';open(f,'wb').write(D(r));fs.append(f)
    n=len(fs);subprocess.run(['ffmpeg','-y','-loglevel','error']+sum([['-i',f] for f in fs],[])+(['-filter_complex',''.join(f'[{i}]scale=640:-1[a{i}];' for i in range(n))+''.join(f'[a{i}]' for i in range(n))+f'hstack={n}'] if n>1 else [])+[o],check=True);[os.remove(f) for f in fs]
