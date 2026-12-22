import sys;slug=sys.argv[1];sys.argv=['vrun.py','none'];__name__='zz'
s_=open('/home/claude/w/vrun.py').read();exec(s_);import fcntl;_lk=open('/home/claude/w/check.lock','w');fcntl.flock(_lk,fcntl.LOCK_EX)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);g=b.new_page()
    g.on('console',lambda m:print('C',m.type,m.text[:300]));g.on('pageerror',lambda e:print('E',e));g.on('requestfailed',lambda r:print('RF',r.url));g.on('response',lambda r:print(r.status,r.url[-60:]) if r.status!=200 else None)
    open(f'v_dbg.html','w').write('<!doctype html><canvas id=c></canvas><script type=importmap>{"imports":{"three":"./node_modules/three/build/three.module.js"}}</script><script>window.EYE='+EYE+f';window.SIDE=0</script><script type=module src="v/ex/{slug}.js"></script>')
    g.goto(f'http://127.0.0.1:{shoot.srv.server_port}/v_dbg.html');t=time.time()
    for i in range(20):
        g.wait_for_timeout(1500);r=g.evaluate('window.ready');print(round(time.time()-t),r)
        if r:break
