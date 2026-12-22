import {start,pose,V,lerp,dumbbell,along,out,incline,toes} from './_h_pull.js';
const I=incline({a:32,y:6.4}),db=[dumbbell({r:.52,w:.62}),dumbbell({r:.52,w:.62})];
start({primary:'rear_delts',secondary:['back'],cam:[-20,17,-26],rects:I.rects,update(r){
 pose({pelvis:I.H,pitch:I.p,neck:-6,head:-4,clav:{e:lerp(0,-1,r),p:lerp(8,-13,r)},
  arm:(S,s)=>({G:V(lerp(2.35,4.15,r)*s,lerp(S.y-5.9,S.y-2.95,r),lerp(S.z,S.z-.75,r)),k:V(-s,0,lerp(.75,.35,r)),pole:V(s,lerp(.1,.55,r),-.55)}),leg:toes(1.4,-5.2)});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
