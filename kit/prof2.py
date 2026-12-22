import sys,time;sys.argv=['run.py','none']
exec(open('run.py').read().split('with sync_playwright')[0])
import re
base=open('kit.js').read()
def mk(sz,sheen,shadow1):
    s=base
    if sz: s=s.replace('W=1080,H=1080',f'W={sz},H={sz}')
    if not sheen: s=s.replace("sheen:.1,sheenColor:new THREE.Color('#fff')","")
    if shadow1: s=s.replace("return ['dark','light'].map(n=>{paint(n);","ren.shadowMap.autoUpdate=false;ren.shadowMap.needsUpdate=true;return ['dark','light'].map(n=>{paint(n);")
    return s
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for name,a in {'base':(0,1,0),'shadow1':(0,1,1),'sh+nosheen':(0,0,1),'864':(864,0,1),'720':(720,0,1)}.items():
        open('kit.js','w').write(mk(*a))
        try:
            g=open_ex(b,'seated-cable-row')
            r=g.evaluate("()=>{const a=performance.now();for(let i=20;i<25;i++)shot(i);return Math.round((performance.now()-a)/5)}")
            open(f'chk/p_{name}.png','wb').write(D(g.evaluate('shot(30)')[0]));print(name,r,'ms');g.close()
        finally: open('kit.js','w').write(base)
