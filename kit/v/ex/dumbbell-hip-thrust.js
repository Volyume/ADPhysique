import {start,pose,V,X,rot,dumbbell,crease,thrustPose,crossBench,handsOnDb,lerp} from './_f_glutes_core_neck.js';
const rects=crossBench(),db=dumbbell({r:.78,w:.75,h:2.0});
start({primary:'glutes',secondary:['hamstrings'],cam:[26,6,24],rects,update(r){
 const T=thrustPose(r),G=crease(T.H,T.p,T.A(1),T.pole(1),1.6,.7);
 pose({pelvis:T.H,pitch:T.p,neck:lerp(4,20,r),head:lerp(2,14,r),arm:(S,s)=>handsOnDb(G,T.p,s),leg:(H,s)=>({A:T.A(s),pole:T.pole(s)})});
 db.position.copy(G);db.quaternion.copy(rot(X,T.p+90))}});
