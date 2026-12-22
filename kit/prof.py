import sys,time;sys.argv=['run.py','none']
exec(open('run.py').read().split('with sync_playwright')[0])
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);t=time.time();g=open_ex(b,'seated-cable-row');print('load',time.time()-t)
    print(g.evaluate('''()=>{const r={};const T=n=>{const a=performance.now();return ()=>r[n]=(r[n]||0)+performance.now()-a};
    const c=document.getElementById('c');for(let i=20;i<26;i++){let e=T('shot');shot(i);e();e=T('png');c.toDataURL('image/png');e();e=T('jpg');c.toDataURL('image/jpeg',.95);e();e=T('getImg');c.getContext('2d').getImageData(0,0,1080,1080);e()}for(const k in r)r[k]=Math.round(r[k]/6);return r}'''))
    t=time.time()
    for i in range(30,36): D(g.evaluate(f'shot({i})')[0])
    print('per frame incl transfer',(time.time()-t)/6)
