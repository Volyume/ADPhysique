import {V,D,lerp,ss,link,dark,out,pose,dir,fk,stand,vSlouch,pulleyAt} from './_wM.js';
import {start} from './_wMlat.js';
import {dhandle} from './_e_arms.js';
const T=[1,-1].map(s=>pulleyAt({x:4.4*s,y:1.3,z:-4.6,travel:3.6,h:16,w:3.2})),h=[0,1].map(()=>dhandle()),c=[0,1].map(()=>link(.06,dark));
start({secondary:['rear_delts','traps'],cam:[17,6,32],cam2:[31,8,-14],setup:{cam:[17,6,32]},fault:{red:['traps'],cam:[6,7,35]},rects:T.flatMap(t=>t.rects),update(r,m){const b=m.bad,q=1-m.set;
 pose({...vSlouch({pelvis:V(0,8.5,.1),pitch:lerp(5,3,r),neck:-3+7*b,head:3*b,clav:{e:lerp(-1,15,r)+16*b,p:lerp(2,0,r)}},q),leg:(H,s)=>({A:V(1.25*s,.71,s>0?1.2:-.9),pole:V(.1*s,0,1)}),
  arm:(S,s)=>fk(S,s,{u:dir(s,lerp(-6,157,r)-6*q,lerp(.14,.44,r)),fa:dir(s,lerp(8,163,r)-4*q,lerp(.16,.42,r)),g:lerp(105,95,r)})});
 ['L','R'].forEach((k,i)=>{const P=T[i].P;c[i].set(h[i].set(out[k].G,out[k].k,P),P);T[i].tw.set(r)})}});
