import {start,pose,V,barbell,vinyl,cyl,crease,thrustPose,crossBench,lerp,plant,thrustArch} from './_f_glutes_core_neck.js';
const rects=crossBench(),bar=barbell({plates:[[2.25,.42]],half:9.6,grip:6.4});cyl(.36,3.8,vinyl(),bar);
start({primary:'glutes',secondary:['hamstrings','quads'],cam:[20,6,27],cam2:[31,8,-6],setup:{cam:[20,6,27]},fault:{red:['lower_back','hips'],cam:[27,17,9]},rects,update(r,m){const b=m.bad,q=1-m.set;
 const T=thrustArch(thrustPose(r),b),G=crease(T.H,T.p,T.A(1),T.pole(1),1.27);
 pose({pelvis:T.H,pitch:T.p+22*q,spine:T.sp+14*q,neck:lerp(4,20,r)-6*b+4*q,head:lerp(2,14,r)-6*b+4*q,arm:(S,s)=>({G:V(2.75*s,G.y,G.z),k:V(-s,0,0),pole:V(s,-.1,-.2)}),leg:(H,s)=>plant(q,s,{A:T.A(s),pole:T.pole(s)},2.0)});
 bar.position.copy(G)}});
