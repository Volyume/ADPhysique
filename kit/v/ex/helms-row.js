import {start,pose,V,lerp,dumbbell,along,out} from './_wG.js';
import {incline,toes} from './_b_pull.js';
const I=incline({a:42,y:6.7}),db=[dumbbell(),dumbbell()];
// dumbbells travel back to the hips; mistake: pulled up to the chest with the elbows wide
start({primary:'back',secondary:['biceps'],cam:[-25,15,-22],cam2:[27,8,-22],setup:{cam:[-33,7,5]},fault:{red:['traps','rear_delts'],cam:[-28,13,-17]},rects:I.rects,update(r,m){const b=m.bad,q=1-m.set,e=I.pt(1.35,.55),c=I.pt(4.6,1.55),A=e.clone().lerp(c,b);
 pose({pelvis:I.H,pitch:I.p-20*q,neck:-6+4*q,head:-4,clav:{e:lerp(1,-3,r)+13*b,p:lerp(8,-13,r)},
  arm:(S,s)=>{const w=r*r*(1-.5*b)+r*.5*b;return {G:V(lerp(2.3,lerp(2.6,3.9,b),r)*s,lerp(S.y-5.95,A.y,r),lerp(S.z,A.z,lerp(w,r,.35))),k:V(-.18*s*r,0,1).lerp(V(-s,0,.2),.85*b),pole:V(s*lerp(.4,1.2,b),lerp(.1,.7,r),-1+.8*b)}},leg:toes(1.4,-5.4,1.97,46)});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
