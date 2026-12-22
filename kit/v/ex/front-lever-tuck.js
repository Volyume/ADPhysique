import {start,pullstation,lever,holdPhase,kp,lerp,ss} from './_wG.js';
const rects=pullstation();
start({primary:'back',secondary:['abs','biceps'],cam:[27,6,-21],cam2:[23,8,26],setup:{cam:[31,5,14]},phase:holdPhase(1.35,3.3),views:[0,.5,1],follow:0,fault:{red:['hips','lower_back'],cam:[28,5,-20],phase:kp([[0,0,0],[.18,1,0],[.28,1,1],[.46,1,1],[.60,1,0],[.72,1,0],[.985,0,0],[1,0,0]])},rects,update(r,m){const b=m.bad,q=1-m.set;
 lever({a:lerp(0,36,r)-9*b,pt:lerp(-4,-90,r)+31*b,sp:lerp(8,14,r)-12*b-6*q,th:lerp(124,122,r)*(1-.97*q)-58*b,kn:lerp(140,140,r)*(1-.9*q)-50*b,pf:30,neck:lerp(-4,14,r),head:lerp(-4,8,r),ce:lerp(14,2,r),cp:lerp(4,-4,r)})}});
