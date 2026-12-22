import {start,pullstation,lever,keys,kp,lerp,ss} from './_wG.js';
const rects=pullstation({x:6.4});
// straight body raised to level on straight arms, held, lowered
const ph=t=>t<.05||t>=4.68?0:t<1.5?ss(.05,1.5,t):t<3.1?1-.010*(1-Math.cos((t-1.5)/1.6*4*Math.PI)):1-ss(3.1,4.68,t);
start({primary:'back',secondary:['abs','biceps'],cam:[23,6,-26],cam2:[20,8,28],setup:{cam:[31,4,14]},phase:ph,views:[0,.5,1],follow:0,fault:{red:['hips','lower_back'],cam:[25,5,-24],phase:kp([[0,0,0],[.20,1,0],[.30,1,1],[.47,1,1],[.61,1,0],[.70,1,0],[.985,0,0],[1,0,0]])},rects,update(r,m){const b=m.bad,q=1-m.set;
 lever({a:lerp(0,49,r)-6*b,pt:lerp(-2,-90,r)+15*b,sp:lerp(2,4,r)+9*b+10*q,th:lerp(3,2,r)-1*b+44*b+16*q,kn:3+30*q,pf:lerp(30,45,r),neck:lerp(-4,12,r)+6*q,head:lerp(-4,6,r),ce:lerp(16,-2,r)+2*q,cp:lerp(4,-6,r)})}});
