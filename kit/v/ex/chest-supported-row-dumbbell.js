import {start,pose,V,D,lerp,rot,dumbbell,along,out,incline,toes} from './_b_pull.js';
const I=incline({a:35,y:6.4}),db=[dumbbell(),dumbbell()];
start({primary:'back',secondary:['biceps'],cam:[-24,15,-23],cam2:[24,9,-24],setup:{cam:[-33,7,4]},fault:{red:['traps']},rects:I.rects,update(r,m){const b=m.bad,q=1-m.set;
 const e=I.pt(3.0,.75);
 pose({pelvis:I.H,pitch:I.p-22*q,neck:-6+4*q,head:-4,clav:{e:lerp(1,-2,r)+27*b,p:lerp(8,-13,r)*(1-.9*b)},
  arm:(S,s)=>({G:V(lerp(2.3,2.75,r)*s,lerp(S.y-5.95,e.y,r),lerp(S.z,e.z,r)+.5*r*(1-r)).lerp(V(2.4*s,S.y-5.0,S.z),b),k:V(-.15*s,.1*r,1),pole:V(s*.4,lerp(.1,.7,r),-1)}),leg:toes(1.4,-5.2)});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
