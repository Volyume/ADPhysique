import {start,pose,V,lerp,onBench,legsBench,columns,handles,sweep} from './_g_press.js';
import * as VA from './_va.js';
const b=onBench(32),c=columns({X:9.6,Z:-4.6,py:1.6,H:17}),h=handles(c.P),arm=sweep(V(.90,-.12,.05),V(-.28,.86,.42),5.7);
start({primary:'chest',secondary:[],first:'lift',cam:[15,11,34],cam2:[-24,13,24],setup:{cam:[-24,13,24]},fault:{red:['elbows','biceps']},follow:0,rects:[...b.rects,...c.rects],update(r,M){const x=M.bad,j=1-M.set;
 const L=VA.lie(j,b.P,b.pt,{inc:32,up:24});pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:-19+L.nk,head:7,clav:{e:-3,p:lerp(-8,2,r)},arm:(S,s)=>arm(S,s,r,-.25,1-.26*VA.ss(0,.7,j)-.34*x),leg:legsBench(3.3)});h();c.set(r)}});
