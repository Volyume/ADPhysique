import {start,pose,V,lerp,onBench,legsBench,columns,handles,sweep} from './_g_press.js';
const b=onBench(32),c=columns({X:9.6,Z:-4.6,py:1.6,H:17}),h=handles(c.P),arm=sweep(V(.90,-.12,.05),V(-.28,.86,.42),5.7);
start({primary:'chest',secondary:[],first:'lift',cam:[15,11,34],rects:[...b.rects,...c.rects],update(r){
 pose({pelvis:b.P,pitch:b.pt,neck:-19,head:7,clav:{e:-3,p:lerp(-8,2,r)},arm:(S,s)=>arm(S,s,r),leg:legsBench(3.3)});h();c.set(r)}});
