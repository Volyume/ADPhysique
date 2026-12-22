import {start,pose,V,D,lerp,ss,dir,fk,pairDB} from './_g_press.js';
import {layY,headRest} from './_f_glutes_core_neck.js';
import * as VA from './_va.js';
// elbows bend first and take the bells back to the head, then the upper arms settle on the floor beside the ribs
const H=V(0,layY(-90),0),h=headRest(H,-90),db=pairDB();
start({primary:'triceps',secondary:[],first:'lower',cam:[30,10,15],cam2:[-29,13,15],setup:{cam:[-26,14,20]},fault:{red:['elbows']},follow:0,rects:[[0,-2.6,3.4,6.2],[0,-6.7,1.5,2.2]],update(r,M){const x=M.bad,j=1-M.set;const q=ss(.12,1,r);
 const L=VA.lie(j,H,-90,{up:44,neck:26});pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:h.neck+L.nk,head:h.head,clav:{e:-2,p:lerp(3,-2,r)},leg:(p,s)=>({A:V(1.5*s,.71,4.6),pole:V(.15*s,1,.4)}),
  arm:(S,s)=>{const bend=lerp(9,139,ss(0,1,r)*.5+r*.5),a=lerp(178,77.5,q);return VA.up(fk(S,s,{u:dir(s,a,lerp(.02,.12,r)+.6*x),fa:dir(s,a+bend,.03-.2*x),g:90}),S,s,L.sp,j,{x:2.0,f:2.1,k:V(0,1,0)})}});db()}});
