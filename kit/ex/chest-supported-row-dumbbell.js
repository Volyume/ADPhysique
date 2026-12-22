import {start,pose,V,D,lerp,rot,dumbbell,along,out,incline,toes} from './_b_pull.js';
const I=incline({a:35,y:6.4}),db=[dumbbell(),dumbbell()];
start({primary:'back',secondary:['biceps'],cam:[-24,15,-23],rects:I.rects,update(r){
 const e=I.pt(3.0,.75);
 pose({pelvis:I.H,pitch:I.p,neck:-6,head:-4,clav:{e:lerp(1,-2,r),p:lerp(8,-13,r)},
  arm:(S,s)=>({G:V(lerp(2.3,2.75,r)*s,lerp(S.y-5.95,e.y,r),lerp(S.z,e.z,r)+.5*r*(1-r)),k:V(-.15*s,.1*r,1),pole:V(s*.4,lerp(.1,.7,r),-1)}),leg:toes(1.4,-5.2)});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
