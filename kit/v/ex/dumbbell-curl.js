import {start,V,lerp,dumbbell,along,out} from '../kit.js';
import {pose,dir,fk,stand,vSlouch,vSwing} from './_e_arms.js';
const db=[dumbbell(),dumbbell()];
start({primary:'biceps',secondary:[],cam:[18,5,31],cam2:[-30,5,14],setup:{cam:[18,5,31]},fault:{mode:'redo',red:['shoulders','front_delts'],cam:[33,5,12]},update(r,m){const q=1-m.set,[P,sw]=vSwing(vSlouch({pelvis:V(0,8.55,0),clav:{e:-1}},q),r,m);
 pose({...P,leg:stand(1.25),arm:(S,s)=>fk(S,s,{u:dir(s,1+34*sw,.14),fa:dir(s,lerp(12,136,r)+8*sw,lerp(.27,.1,r)),g:lerp(12,4,r)+76*q})});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
