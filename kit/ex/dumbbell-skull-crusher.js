import {start,V,lerp,bench,dumbbell,along,out} from '../kit.js';
import {pose,dir,fk} from './_e_arms.js';
const bn=bench({y:4.4,z0:1.0,z1:-7.8}),db=[dumbbell(),dumbbell()];
start({primary:'triceps',secondary:[],first:'lower',cam:[27,12,17],rects:bn.rects,update(r){
 pose({pelvis:V(0,5.62,0),pitch:-90,neck:4,clav:{e:-1,p:4},leg:(H,s)=>({A:V(2.3*s,.71,2.7),pole:V(.35*s,1,.7)}),
  arm:(S,s)=>fk(S,s,{u:dir(s,179,.02),fa:dir(s,lerp(190,298,r),.02),g:90})});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
