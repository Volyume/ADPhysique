import {start,V,lerp,ss,dumbbell} from '../kit.js';
import {pose,dir,fk,vAtStart} from './_e_arms.js';
import {onBench,legsBench} from './_a_press.js';
import {dbs} from './_j_arms_core.js';
const b=onBench(52),db=[dumbbell(),dumbbell()];
start({primary:'biceps',secondary:[],cam:[24,8,20],cam2:[-20,8,25],setup:{cam:[24,8,20]},fault:{phase:vAtStart(),red:['shoulders','front_delts'],cam:[33,6,6]},rects:b.rects,update(r,m){const e=m.bad,q=1-m.set;
 pose({pelvis:b.P,pitch:b.pt+36*q,spine:10*q,neck:2+6*q,head:6,clav:{e:-3,p:-8+10*q+10*e},leg:legsBench(3.3),arm:(S,s)=>fk(S,s,{u:dir(s,1+44*e,.17+.13*e),fa:dir(s,lerp(10,137,r)+lerp(40,16,r)*e,lerp(.2,.14,r)+.2*Math.sin(Math.PI*r)),g:lerp(75,8,ss(.08,.6,r))})});
 dbs(db)}});
