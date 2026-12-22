import subprocess
from shoot2 import *
with sync_playwright() as p:
    g=page(p); print(g.evaluate('report()'))
    print(g.evaluate('''()=>{const o={};for(const [n,ps] of Object.entries({normal:[9,30,50,70,88].map(t=>({theta:t})),shrug:[0,.2,.4,.6,.8,1].map(r=>r)})){window.slip=0;window.reach=0;for(let t=0;t<(n=='normal'?6:0);t+=.1)shot(t,1);if(n=='shrug')for(let t=15.7;t<21.6;t+=.1)shot(t,0);o[n]=[(window.slip*100).toFixed(1),(window.reach*100).toFixed(2)]}return o}'''))
    fs=[]
    for i,a in enumerate([({'theta':88},[4,1.5,16],[0,13.4,1],12,'dark'),({'theta':80,'shrug':20,'trap':1,'act':.4},[-7,8.5,34],[0,11,1],26,'light'),({'theta':9},[12,3,12],[3,9,2],20,'light'),({'theta':9,'fwd':19,'tuck':1},[27,4.2,24],[1,9,1],24,'dark'),({'theta':80,'shrug':20,'trap':1,'act':.4},[9,2,16],[4.5,11,2],18,'dark'),({'theta':88},[9,-2,16],[4.5,11,2.6],18,'light')]):
        open(f'c{i}.png','wb').write(D(g.evaluate('a=>dbg(...a)',list(a))));fs.append(f'c{i}.png')
    grid(fs,'m.png',3)
