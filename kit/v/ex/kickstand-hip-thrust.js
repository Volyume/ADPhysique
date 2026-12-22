import {start,pose,V,barbell,vinyl,cyl,crease,thrustPose,crossBench,lerp,rot,ss} from './_f_glutes_core_neck.js';
import {toe} from './_c_squat_hinge.js';
import {mixA,redSide} from './_e_arms.js';
const rects=crossBench(),bar=barbell({plates:[[2.25,.42]],half:9.6,grip:6.4});cyl(.36,3.8,vinyl(),bar);redSide(-1);
// left foot flat does the work, right foot is drawn back and rests on its toes
start({primary:'glutes',secondary:['hamstrings'],cam:[28,12,17],cam2:[-27,12,18],setup:{cam:[28,12,17]},fault:{red:['quads','calves'],cam:[-28,12,16]},rects,update(r,m){const b=m.bad,q=1-m.set;
 const T=thrustPose(r),G=crease(T.H,T.p,T.A(1),T.pole(1),1.27),d=36*(1-.86*b)*(1-Math.min(1,q*1.6)),f=toe(V(-1.4,.71,6.55+1.55*q),-1,d);f.A.y+=.9*Math.sin(Math.PI*q);
 const g=ss(0,1,Math.min(1,q*1.7));
 pose({pelvis:T.H,pitch:T.p,roll:4*b,neck:lerp(4,20,r)-4*q,head:lerp(2,14,r),arm:(S,s)=>({...mixA({G:V(2.75*s,G.y,G.z),k:V(-s,0,0),pole:V(s,-.1,-.2)},{G:V(3.1*s,G.y+1.2,G.z-.4)},g),curl:1-.75*g}),leg:(H,s)=>s>0?{A:T.A(s).add(V(0,.09*b,-.18*b)),pole:T.pole(s),...(b?{foot:rot(V(0,1,0),6).multiply(rot(V(1,0,0),-16*b))}:{})}:{...f,pole:V(-.16,1,.3)}});
 bar.position.copy(G)}});
