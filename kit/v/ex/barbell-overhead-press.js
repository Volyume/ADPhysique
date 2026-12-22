import {start,pose,V,lerp,ss,reachY,barbell} from './_a_press.js';
import * as VA from './_va.js';
const bar=barbell({plates:[[2.25,.42]],half:9.6,grip:6.2});
start({primary:'front_delts',secondary:['triceps','side_delts'],first:'lift',cam:[17,3,34],cam2:[-25,5,26],setup:{cam:[-25,5,26]},fault:{red:['shoulders'],cam:[33,4,15]},follow:0,update(r,M){const x=M.bad,j=1-M.set;
 const m=Math.sin(Math.PI*Math.min(1,r/.9)),back=ss(0,.22,r)*(1-ss(.5,.85,r)),G=V(0,lerp(14.15,19.85,r),lerp(1.5,.15,ss(.42,1,r))+3.0*x*r-.75*j),y0=14.15-1.35*j;
 pose({pelvis:V(0,8.55-1.35*j,-.8*j-.5*x*r),pitch:-3*back-1+4*x*r+2*j,neck:-13*back+2*r,head:-9*back,clav:{e:lerp(0,17,r)},arm:(S,s)=>{G.y=lerp(y0,S.y+reachY(.58,G.z-S.z),r);return {G:V(2.75*s,G.y,G.z),k:V(-s,0,0),pole:V(s*lerp(.55,1,r),lerp(-1,-.35,r)-.5*j,lerp(.55,.35,r)-.3*j)}},
  leg:(H,s)=>({A:V(1.45*s,.71,0),pole:V(.12*s,0,1)})});bar.position.copy(G)}});
