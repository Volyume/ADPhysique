import {start,V,lerp,dumbbell,pose,dir,fk,dbs} from './_wM.js';
import {incline,toes} from './_b_pull.js';
const I=incline({a:46,y:7.2,hi:4.6}),db=[dumbbell(),dumbbell()];
start({cam:[25,6,25],cam2:[-9,8,33],setup:{cam:[25,6,25]},fault:{red:['elbows','shoulders'],cam:[33,7,6]},rects:I.rects,update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:I.H,pitch:I.p-12*q,spine:-14*q,neck:-10-6*q,head:-8,clav:{e:2,p:8-16*b},leg:toes(1.4,-5.0),arm:(S,s)=>fk(S,s,{u:dir(s,4-52*b,.10),fa:dir(s,lerp(12,138,r)-34*b,lerp(.14,.05,r)),g:lerp(14,4,r)})});dbs(db)}});
