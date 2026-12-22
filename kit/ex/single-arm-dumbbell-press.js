import {start,pose,V,lerp,reachY,stand,dumbbell,along,out} from './_g_press.js';
import {handOnHip} from './_f_glutes_core_neck.js';
const d=dumbbell(),H=V(0,8.55,0);
start({primary:'front_delts',secondary:['triceps','side_delts'],first:'lift',cam:[17,4,33],update(r){
 pose({pelvis:H,pitch:1,neck:0,thumb:{R:0},clav:{L:{e:lerp(1,17,r)},R:{e:-1}},arm:(S,s)=>s>0?{G:V(lerp(3.6,2.75,r),lerp(S.y+1.15,S.y+reachY(.58,.1-S.z),r),lerp(.75,.1,r)),k:V(-1,0,.12),pole:V(1,lerp(-1,-.4,r),.45)}:handOnHip(H,s,1),leg:stand(1.55)});
 along(d,out.L.G,out.L.k)}});
