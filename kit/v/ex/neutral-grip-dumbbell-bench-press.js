import {start,pose,V,lerp,reachY,onBench,legsBench,pairDB,VA} from './_wB.js';
// palms face each other: the dumbbells point along the body
const b=onBench(0),db=pairDB(),K=V(0,0,-1);
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[23,17,24],cam2:[-22,20,21],setup:{cam:[-22,20,21]},fault:{red:['shoulders'],phase:VA.pre,cam:[9,27,-22]},follow:0,rects:b.rects,update(r,M){const x=M.bad*(1-r),j=1-M.set;
 const L=VA.lie(j,b.P,b.pt,{inc:0,up:42});pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:-19+L.nk,head:7,clav:{e:-3,p:-6},arm:(S,s)=>VA.up({G:V(s*(lerp(1.45,3.1,r)+.15*Math.sin(Math.PI*r)+2.7*x),lerp(S.y+reachY(.72,.2)-1.15*x,7.55,r),lerp(-5.25,-4.05,r)),k:K.clone(),pole:V(s*lerp(.8,.62,r),-1,.85)},S,s,L.sp,j,{x:2.0,k:V(0,1,0)}),leg:legsBench()});db()}});
