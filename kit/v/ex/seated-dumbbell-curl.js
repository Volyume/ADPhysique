import {start,V,lerp,ss,dumbbell,bench} from '../kit.js';
import {pose,dir,fk,vSlouch} from './_e_arms.js';
import {dbs} from './_j_arms_core.js';
const b=bench({y:4.47,z0:1.1,z1:-4.0,w:2.7}),db=[dumbbell(),dumbbell()];
start({primary:'biceps',secondary:[],cam:[20,7,28],cam2:[-28,7,18],setup:{cam:[20,7,28]},fault:{mode:'redo',red:['lower_back','shoulders'],cam:[33,6,9]},rects:b.rects,update(r,m){const q=1-m.set,w=m.f&&r<.5?Math.sin(Math.PI*r/.5):0,k=m.f?ss(.25,.95,r):0;
 const P=vSlouch({pelvis:V(0,5.32,0),pitch:1+12*w-27*k,neck:2+10*k,clav:{e:-1}},q);P.pelvis=V(0,5.32,0);
 pose({...P,leg:(H,s)=>({A:V(1.9*s,.71,3.1),pole:V(.15*s,1,.8)}),arm:(S,s)=>fk(S,s,{u:dir(s,-3+26*k,.17),fa:dir(s,lerp(6,136,r)-4*k,lerp(.2,.12,r)),g:lerp(88,6,ss(.12,.55,r))})});
 dbs(db)}});
