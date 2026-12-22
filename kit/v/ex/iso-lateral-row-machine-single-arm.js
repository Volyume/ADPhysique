import {start,pose,V,lerp,reach,lap,rowBase,rowLeg,lowLever,PH} from './_wA.js';
import {redArm} from './_vf.js';
const rects=rowBase(),lev=[1,-1].map(s=>lowLever(s,{style:'v',own:true,X0:3.7,gx:2.55}));redArm(1);
start({primary:'back',secondary:['biceps'],cam:[24,11,-26],cam2:[-25,12,-25],setup:{cam:[34,7,4]},fault:{red:['lower_back','shoulders'],cam:[13,17,-30]},rects:[...rects,[2.95,4.6,1,4.6],[-2.95,4.6,1,4.6]],update(r,m){const b=m.bad,q=1-m.set,h=lev[0].set(lerp(14,-32,r)-6*b);lev[1].set(14);
 pose({pelvis:V(0,PH,0),pitch:3-13*q-5*b,twist:40*b,neck:-2,clav:{L:{e:lerp(2,-3,r),p:lerp(10,-12,r)},R:{e:0,p:2}},arm:(S,s)=>s>0?reach({...h,pole:V(s*.45,-.8,lerp(-.3,-1,r))},q,{...lap(s,PH,1.9),via:V(3.3*s,7.6,4.4)}):lap(s,PH,1.9),leg:rowLeg})}});
