import {start,pose,V,D,DIM,lerp,reachY,pairDB} from './_g_press.js';
import {layY,headRest} from './_f_glutes_core_neck.js';
import * as VA from './_va.js';
const H=V(0,layY(-90),0),h=headRest(H,-90),db=pairDB(),EY=.52;
start({primary:'chest',secondary:['triceps'],first:'lower',cam:[24,15,22],cam2:[-25,14,21],setup:{cam:[-25,14,21]},fault:{red:['elbows'],phase:VA.bounce},follow:0,rects:[[0,-2.6,3.4,6.2],[0,-6.7,1.5,2.2]],update(r,M){const x=M.bad,j=1-M.set;
 const L=VA.lie(j,H,-90,{up:44,neck:26});pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:h.neck+L.nk,head:h.head,clav:{e:-3,p:-4},arm:(S,s)=>{const w=V(.80*s,0,.60),d=Math.sqrt(Math.max(0,DIM.LUP**2-(S.y-EY)**2)),E=V(S.x,EY,S.z).addScaledVector(w,d),bot=V(E.x-.05*s,EY+DIM.LF+DIM.GR-.03,E.z+DIM.GP*.9);
   return VA.up({G:V(lerp(1.75*s,bot.x,r)+.2*s*Math.sin(Math.PI*r),lerp(S.y+reachY(.42,.2),bot.y,r),lerp(S.z+.2,bot.z,r)),k:V(-s,0,.35*r),pole:V(s*.85,-.9,.62)},S,s,L.sp,j,{x:2.6})},
  leg:(q,s)=>({A:V(1.5*s,.71,4.6),pole:V(.15*s,1,.4)})});db()}});
