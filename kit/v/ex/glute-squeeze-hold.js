import {start,pose,V,rot,Y,lerp,ss,twice,side,slouch} from './_wE.js';
// squeeze builds, is held with small breaths, then let go. the pelvis tucks under, the knees straighten
const ph=t=>t<=0||t>=4.7?0:ss(.1,1.0,t)*(1-ss(3.8,4.6,t))*(1-.05*Math.sin(Math.PI*clampT(t))**2),clampT=t=>Math.max(0,Math.min(1,(t-1.2)/2.4))*2;
start({primary:'glutes',secondary:[],cam:[20,5,-30],cam2:[-27,5,-24],setup:{cam:[31,5,-12]},follow:0,phase:twice(ph),fault:{red:['knees'],cam:[23,6,26]},update(r,m){const b=m.bad,q=1-m.set,g=r*(1-b),sl=slouch(q);
 pose({pelvis:V(0,lerp(8.47,8.56,r)-.05*b,lerp(-.12,.30,g)),pitch:lerp(11,-7,g)+sl.pitch,spine:lerp(-16,9,g)+sl.spine,neck:lerp(3,-1,g)+sl.neck,head:sl.head,clav:{p:sl.p},arm:(S,s)=>({...side(S,s,12,{zf:.05,soft:.2}),curl:lerp(.35,1,r)}),
  leg:(h,s)=>({A:V(1.2*s,.71,0),pole:V((.10-1.3*b)*s,0,1),foot:rot(Y,8*s)})})}});
