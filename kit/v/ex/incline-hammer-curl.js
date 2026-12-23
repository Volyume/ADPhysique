import {start,V,lerp,dumbbell,pose,dir,fk,vAtStart,dbs} from './_wM.js';
import {onBench,legsBench} from './_a_press.js';
const b=onBench(52),db=[dumbbell(),dumbbell()];
start({secondary:['forearms'],cam:[27,8,16],cam2:[-20,8,25],setup:{cam:[27,8,16]},fault:{phase:vAtStart(),red:['shoulders','front_delts'],cam:[33,6,6]},rects:b.rects,update(r,m){const e=m.bad,q=1-m.set;
 pose({pelvis:b.P,pitch:b.pt+36*q,spine:10*q,neck:2+6*q,head:6,clav:{e:-3,p:-8+10*q+10*e},leg:legsBench(3.3),arm:(S,s)=>fk(S,s,{u:dir(s,1+44*e,.17+.10*e),fa:dir(s,lerp(10,136,r)+lerp(40,16,r)*e,lerp(.17,.10,r)),g:90})});dbs(db)}});
