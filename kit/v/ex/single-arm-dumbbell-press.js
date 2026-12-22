import {start,pose,V,lerp,reachY,stand,dumbbell,along,out} from './_g_press.js';
import {handOnHip} from './_f_glutes_core_neck.js';
import * as VA from './_va.js';
const d=dumbbell(),H=V(0,8.55,0);
start({primary:'front_delts',secondary:['triceps','side_delts'],first:'lift',cam:[17,4,33],cam2:[-24,6,28],setup:{cam:[-24,6,28]},fault:{red:['abs','lower_back']},follow:0,update(r,M){const x=M.bad,j=1-M.set;
 const Hx=H.clone().add(V(.75*x,-.05*x,0));pose({pelvis:Hx,pitch:1,spine:13*j,side:27*x,neck:8*j,thumb:{R:0},clav:{L:{e:lerp(1,17,r)},R:{e:-1}},arm:(S,s)=>s>0?VA.curlUp({G:V(lerp(3.6,2.75,r)-1.9*x,lerp(S.y+1.15,S.y+reachY(.58,.1-S.z),r),lerp(.75,.1,r)),k:V(-1,0,.12),pole:V(1,lerp(-1,-.4,r),.45)},s,j,V(3.7,8.0,1.1),1.3):handOnHip(Hx,s,1),leg:stand(1.55)});
 along(d,out.L.G,out.L.k)}});
