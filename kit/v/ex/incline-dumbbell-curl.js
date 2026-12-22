import {start,V,lerp,ss,dumbbell} from '../kit.js';
import {pose,dir,fk} from './_e_arms.js';
import {onBench,legsBench} from './_a_press.js';
import {dbs} from './_j_arms_core.js';
const b=onBench(52),db=[dumbbell(),dumbbell()];
start({primary:'biceps',secondary:[],cam:[24,8,20],rects:b.rects,update(r){
 pose({pelvis:b.P,pitch:b.pt,neck:2,head:6,clav:{e:-3,p:-8},leg:legsBench(3.3),arm:(S,s)=>fk(S,s,{u:dir(s,1,.17),fa:dir(s,lerp(10,137,r),lerp(.2,.14,r)+.2*Math.sin(Math.PI*r)),g:lerp(75,8,ss(.08,.6,r))})});
 dbs(db)}});
