import {start,pose,V,X,rot,dumbbell,crease,thrustPose,crossBench,handsOnDb,lerp,plant,onToes} from './_f_glutes_core_neck.js';
const rects=crossBench(),db=dumbbell({r:.78,w:.75,h:2.0});
start({primary:'glutes',secondary:['hamstrings'],cam:[26,6,24],cam2:[31,8,-6],setup:{cam:[26,6,24]},fault:{red:['ankles','quads'],cam:[31,5,14]},rects,update(r,m){const b=m.bad,q=1-m.set;
 const T=thrustPose(r),G=crease(T.H,T.p,T.A(1),T.pole(1),1.6,.7);
 pose({pelvis:T.H,pitch:T.p+22*q,spine:14*q,neck:lerp(4,20,r)+4*q,head:lerp(2,14,r)+4*q,arm:(S,s)=>handsOnDb(G,T.p,s),leg:(H,s)=>onToes(b,s,plant(q,s,{A:T.A(s),pole:T.pole(s)},2.0),32)});
 db.position.copy(G);db.quaternion.copy(rot(X,T.p+90))}});
