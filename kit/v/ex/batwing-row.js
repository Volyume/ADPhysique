import {start,pose,V,lerp,ss,dumbbell,along,out,kp} from './_wG.js';
import {incline,toes} from './_b_pull.js';
const I=incline({a:35,y:6.4}),db=[dumbbell(),dumbbell()];
// up, a long squeeze with small breaths, slowly down
const ph=t=>t<.1||t>=4.65?0:t<1.1?ss(.1,1.1,t):t<3.3?1-.02*(1-Math.cos((t-1.1)/2.2*4*Math.PI)):1-ss(3.3,4.65,t);
start({primary:'back',secondary:['biceps'],cam:[25,16,-22],cam2:[-25,9,-23],setup:{cam:[33,7,5]},phase:ph,views:[0,.5,1],fault:{red:['lower_back','hips'],cam:[34,7,-5],phase:kp([[0,0,0],[.16,1,0],[.27,1,1],[.42,1,1],[.55,1,0],[.76,.99,0],[.985,0,0],[1,0,0]])},rects:I.rects,update(r,m){const b=m.bad,q=1-m.set,e=I.pt(2.75,.62);
 pose({pelvis:I.H,pitch:I.p-22*q-22*b,spine:-17*b,neck:-6+4*q-6*b,head:-4,clav:{e:lerp(1,-4,r),p:lerp(9,-19,r)},
  arm:(S,s)=>({G:V(lerp(2.3,2.55,r)*s,lerp(S.y-5.95,e.y,r)+1.2*b,lerp(S.z,e.z,r)+.5*r*(1-r)-.5*b),k:V(-.08*s,.1*r,1),pole:V(s*.22,lerp(.1,.8,r),-1)}),leg:toes(1.4,-5.2)});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
