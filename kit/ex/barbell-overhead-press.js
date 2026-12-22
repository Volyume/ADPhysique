import {start,pose,V,lerp,ss,reachY,barbell} from './_a_press.js';
const bar=barbell({plates:[[2.25,.42]],half:9.6,grip:6.2});
start({primary:'front_delts',secondary:['triceps','side_delts'],first:'lift',cam:[17,3,34],update(r){
 const m=Math.sin(Math.PI*Math.min(1,r/.9)),back=ss(0,.22,r)*(1-ss(.5,.85,r)),G=V(0,lerp(14.15,19.85,r),lerp(1.5,.15,ss(.42,1,r)));
 pose({pelvis:V(0,8.55,.0),pitch:-3*back-1,neck:-13*back+2*r,head:-9*back,clav:{e:lerp(0,17,r)},arm:(S,s)=>{G.y=lerp(14.15,S.y+reachY(.58,G.z-S.z),r);return {G:V(2.75*s,G.y,G.z),k:V(-s,0,0),pole:V(s*lerp(.55,1,r),lerp(-1,-.35,r),lerp(.55,.35,r))}},
  leg:(H,s)=>({A:V(1.45*s,.71,0),pole:V(.12*s,0,1)})});bar.position.copy(G)}});
