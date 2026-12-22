import {onBench,legsBench,columns,handles,sweep,start,pose,V,lerp,VA} from './_wB.js';
const b=onBench(30),c=columns({X:11,Z:-4.0,py:1.6,H:17}),h=handles(c.P),arm=sweep(V(.94,.12,.02),V(-.26,.93,.24),5.7);
start({primary:'chest',secondary:[],first:'lift',cam:[-15,14,29],cam2:[15,16,29],setup:{cam:[15,16,29]},fault:{red:['elbows','biceps'],cam:[-14,20,26]},follow:0,rects:[...b.rects,...c.rects],update(r,M){const x=M.bad,j=1-M.set;
 const L=VA.lie(j,b.P,b.pt,{inc:30,up:24});pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:-19+L.nk,head:7,clav:{e:-3,p:lerp(-8,2,r)},arm:(S,s)=>arm(S,s,r,-.1,1-.26*VA.ss(0,.7,j)-.34*x),leg:legsBench(3.3)});h();c.set(r)}});
