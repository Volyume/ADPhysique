import {start,pose,V,D,lerp,ss,dir,fk,pairDB} from './_g_press.js';
import {layY,headRest} from './_f_glutes_core_neck.js';
// elbows bend first and take the bells back to the head, then the upper arms settle on the floor beside the ribs
const H=V(0,layY(-90),0),h=headRest(H,-90),db=pairDB();
start({primary:'triceps',secondary:[],first:'lower',cam:[30,10,15],rects:[[0,-2.6,3.4,6.2],[0,-6.7,1.5,2.2]],update(r){const q=ss(.12,1,r);
 pose({pelvis:H,pitch:-90,neck:h.neck,head:h.head,clav:{e:-2,p:lerp(3,-2,r)},leg:(p,s)=>({A:V(1.5*s,.71,4.6),pole:V(.15*s,1,.4)}),
  arm:(S,s)=>{const bend=lerp(9,139,ss(0,1,r)*.5+r*.5),a=lerp(178,77.5,q);return fk(S,s,{u:dir(s,a,lerp(.02,.12,r)),fa:dir(s,a+bend,.03),g:90})}});db()}});
