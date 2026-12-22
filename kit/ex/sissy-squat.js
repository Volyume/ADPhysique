import {start,pose,V,D,lerp,DIM,toe,post,relaxed} from './_i_legs.js';
const ps=post(-3.0,.6,12.4),g=ps.grip(9.6);
start({primary:'quads',secondary:[],first:'lower',cam:[31,5,14],rects:ps.rects,update(r){const deg=lerp(12,46,r),sh=lerp(6,60,r)*D,th=lerp(3,54,r),t=th*D,A=toe(V(0,.71,0),1,deg,0).A,H=V(0,A.y+DIM.LS*Math.cos(sh)+DIM.LT*Math.cos(t)-.02,A.z+DIM.LS*Math.sin(sh)-DIM.LT*Math.sin(t));
 pose({pelvis:H,pitch:-th,neck:th*.35,head:th*.2,arm:(S,s)=>s<0?g(S,s):relaxed(S,s,12),leg:(h,s)=>({...toe(V(1.0*s,.71,0),s,deg,4*s),pole:V(.08*s,.6,1)})})}});
