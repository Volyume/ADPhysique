import {start,V,lerp,bench,dumbbell,along,out} from '../kit.js';
import {pose,dir,fk,vWing,mixA} from './_e_arms.js';
const bn=bench({y:4.4,z0:1.0,z1:-7.8}),db=[dumbbell(),dumbbell()];
start({primary:'triceps',secondary:[],first:'lower',cam:[27,12,17],cam2:[-20,14,25],setup:{cam:[27,12,17]},fault:{red:['elbows','shoulders'],cam:[8,18,28]},rects:bn.rects,update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:V(0,5.62,0),pitch:-90,neck:4,clav:{e:-1,p:4-6*q},leg:(H,s)=>({A:V(2.3*s,.71,2.7),pole:V(.35*s,1,.7)}),
  arm:(S,s)=>mixA(vWing(fk(S,s,{u:dir(s,179,.02),fa:dir(s,lerp(190,298,r),.02),g:90}),s,b),{G:V(2.75*s,7.75,-4.3),pole:V(.55*s,-.8,.5)},q)});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
