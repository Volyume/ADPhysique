import {start,pose,V,barbell,vinyl,cyl,crease,thrustPose,crossBench,lerp} from './_f_glutes_core_neck.js';
import {toe} from './_c_squat_hinge.js';
const rects=crossBench(),bar=barbell({plates:[[2.25,.42]],half:9.6,grip:6.4});cyl(.36,3.8,vinyl(),bar);
// left foot flat does the work, right foot is drawn back and rests on its toes
start({primary:'glutes',secondary:['hamstrings'],cam:[18,4,30],rects,update(r){
 const T=thrustPose(r),G=crease(T.H,T.p,T.A(1),T.pole(1),1.27),f=toe(V(-1.4,.71,6.55),-1,36);
 pose({pelvis:T.H,pitch:T.p,neck:lerp(4,20,r),head:lerp(2,14,r),arm:(S,s)=>({G:V(2.75*s,G.y,G.z),k:V(-s,0,0),pole:V(s,-.1,-.2)}),leg:(H,s)=>s>0?{A:T.A(s),pole:T.pole(s)}:{...f,pole:V(-.16,1,.3)}});
 bar.position.copy(G)}});
